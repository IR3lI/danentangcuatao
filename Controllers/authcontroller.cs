using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using danentang.Models;
using BCrypt.Net;
using danentang.Services;

namespace danentang.Controllers
{
    /// <summary>
    /// Controller xác thực - đăng nhập, đăng ký, làm mới token, đổi mật khẩu và lấy profile.
    /// Sử dụng JWT cho access token và refresh token rotation.
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly IConfiguration _configuration;

        // Tiêm (Inject) IConfiguration để đọc file appsettings.json
        public AuthController(IConfiguration configuration)
        {
            _configuration = configuration;
        }

        private readonly string _usersPath = "data/users.json";
        private readonly string _refreshTokensPath = "data/refresh_tokens.json";

        /// <summary>
        /// POST: api/auth/login - Đăng nhập với email và mật khẩu.
        /// Trả về access token (JWT) và refresh token nếu thành công.
        /// </summary>
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginRequest request, [FromServices] JsonFileService fileService)
        {
            // 1. Đọc dữ liệu từ file JSON thông qua Service
            var users = fileService.GetData<User>(_usersPath);

            // 2. Dùng LINQ để tìm User theo Email
            var userInDb = users.FirstOrDefault(u => u.Email == request.Email);

            if (userInDb == null)
            {
                return Unauthorized(new { status = "error", message = "Tài khoản không tồn tại." });
            }

            // 3. Kiểm tra mật khẩu (BCrypt)
            bool isPasswordValid = BCrypt.Net.BCrypt.Verify(request.Password, userInDb.PasswordHash);

            if (!isPasswordValid)
            {
                return Unauthorized(new { status = "error", message = "Mật khẩu không đúng." });
            }

            // 5. Nếu thành công, tạo JWT Token (access token)
            string accessToken = GenerateJwtToken(userInDb);

            // 6. Tạo Refresh Token
            string refreshToken = GenerateRefreshToken();
            SaveRefreshToken(fileService, refreshToken, userInDb.Id);

            // 7. Trả về cả access token và refresh token
            return Ok(new
            {
                status = "success",
                data = new
                {
                    token = accessToken,
                    refreshToken = refreshToken,
                    fullName = userInDb.FullName
                }
            });
        }

        /// <summary>
        /// POST: api/auth/refresh - Làm mới access token bằng refresh token.
        /// Áp dụng Refresh Token Rotation: thu hồi token cũ và tạo cặp token mới.
        /// </summary>
        [HttpPost("refresh")]
        public IActionResult Refresh([FromBody] RefreshRequest request, [FromServices] JsonFileService fileService)
        {
            // 1. Tìm refresh token trong file
            var tokens = fileService.GetData<RefreshToken>(_refreshTokensPath);
            var storedToken = tokens.FirstOrDefault(t => t.Token == request.RefreshToken && !t.IsRevoked);

            if (storedToken == null)
            {
                return Unauthorized(new { status = "error", message = "Refresh token không hợp lệ." });
            }

            // 2. Kiểm tra hết hạn
            if (storedToken.ExpiresAt < DateTime.UtcNow)
            {
                storedToken.IsRevoked = true;
                fileService.SaveData(_refreshTokensPath, tokens);
                return Unauthorized(new { status = "error", message = "Refresh token đã hết hạn." });
            }

            // 3. Tìm user
            var users = fileService.GetData<User>(_usersPath);
            var user = users.FirstOrDefault(u => u.Id == storedToken.UserId);
            if (user == null)
            {
                return Unauthorized(new { status = "error", message = "Người dùng không tồn tại." });
            }

            // 4. Thu hồi refresh token cũ
            storedToken.IsRevoked = true;
            fileService.SaveData(_refreshTokensPath, tokens);

            // 5. Tạo cặp token mới (Rotation)
            string newAccessToken = GenerateJwtToken(user);
            string newRefreshToken = GenerateRefreshToken();
            SaveRefreshToken(fileService, newRefreshToken, user.Id);

            return Ok(new
            {
                status = "success",
                data = new
                {
                    token = newAccessToken,
                    refreshToken = newRefreshToken,
                    fullName = user.FullName
                }
            });
        }

        /// <summary>
        /// POST: api/auth/logout - Đăng xuất và thu hồi refresh token.
        /// </summary>
        [HttpPost("logout")]
        public IActionResult LogoutApi([FromBody] RefreshRequest request, [FromServices] JsonFileService fileService)
        {
            // Thu hồi refresh token khi logout
            var tokens = fileService.GetData<RefreshToken>(_refreshTokensPath);
            var storedToken = tokens.FirstOrDefault(t => t.Token == request.RefreshToken && !t.IsRevoked);
            if (storedToken != null)
            {
                storedToken.IsRevoked = true;
                fileService.SaveData(_refreshTokensPath, tokens);
            }
            return Ok(new { status = "success", message = "Đã đăng xuất." });
        }

        /// <summary>
        /// POST: api/auth/register - Đăng ký tài khoản mới.
        /// Kiểm tra email trùng và mã hóa mật khẩu bằng BCrypt.
        /// </summary>
        [HttpPost("register")]
        public IActionResult Register([FromBody] RegisterRequest request, [FromServices] JsonFileService fileService)
        {
            var users = fileService.GetData<User>(_usersPath);

            if (users.Any(u => u.Email == request.Email))
            {
                return BadRequest(new { status = "error", message = "Email đã tồn tại." });
            }

            var newUser = new User
            {
                Id = users.Count > 0 ? users.Max(u => u.Id) + 1 : 1,
                Email = request.Email,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password),
                FullName = request.FullName
            };

            users.Add(newUser);
            fileService.SaveData(_usersPath, users);

            return Ok(new { status = "success", message = "Đăng ký thành công.", data = new { id = newUser.Id, email = newUser.Email, fullName = newUser.FullName } });
        }

        /// <summary>
        /// GET: api/auth/employees - Lấy danh sách nhân viên (id, tên) để dùng cho dropdown chọn nhân viên.
        /// Không trả về mật khẩu hay thông tin nhạy cảm.
        /// </summary>
        [HttpGet("employees")]
        [Authorize]
        public IActionResult GetEmployees([FromServices] JsonFileService fileService)
        {
            var users = fileService.GetData<User>(_usersPath);
            var employees = users.Select(u => new { id = u.Id, fullName = u.FullName }).ToList();
            return Ok(employees);
        }

        /// <summary>
        /// GET: api/auth/me - Lấy thông tin user hiện tại từ JWT claims.
        /// Yêu cầu xác thực.
        /// </summary>
        [HttpGet("me")]
        [Authorize]
        public IActionResult GetProfile([FromServices] JsonFileService fileService)
        {
            var userId = int.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? "0");
            var email = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value ?? "";
            var fullName = User.FindFirst(System.Security.Claims.ClaimTypes.Name)?.Value ?? "";

            return Ok(new { id = userId, email, fullName });
        }

        /// <summary>
        /// PUT: api/auth/change-password - Đổi mật khẩu người dùng.
        /// Kiểm tra mật khẩu hiện tại trước khi cho phép đổi.
        /// </summary>
        [HttpPut("change-password")]
        [Authorize]
        public IActionResult ChangePassword([FromBody] ChangePasswordRequest request, [FromServices] JsonFileService fileService)
        {
            var userId = int.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? "0");
            var users = fileService.GetData<User>(_usersPath);
            var user = users.FirstOrDefault(u => u.Id == userId);

            if (user == null)
                return NotFound(new { status = "error", message = "Người dùng không tồn tại." });

            if (!BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.PasswordHash))
                return BadRequest(new { status = "error", message = "Mật khẩu hiện tại không đúng." });

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);
            fileService.SaveData(_usersPath, users);

            return Ok(new { status = "success", message = "Đổi mật khẩu thành công." });
        }

        /// <summary>
        /// Tạo JWT access token với thời gian sống 15 phút.
        /// Chứa claims: NameIdentifier, Email, Name.
        /// </summary>
        private string GenerateJwtToken(User user)
        {
            var securityKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_configuration["Jwt:Key"]));
            var credentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);

            // Chứa thông tin đính kèm vào Token (Ví dụ: Id của user)
            var claims = new[]
            {
                new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new Claim(ClaimTypes.Email, user.Email),
                new Claim(ClaimTypes.Name, user.FullName)
            };

            var token = new JwtSecurityToken(
                issuer: _configuration["Jwt:Issuer"],
                audience: _configuration["Jwt:Audience"],
                claims: claims,
                expires: DateTime.Now.AddMinutes(15), // Access token sống 15 phút
                signingCredentials: credentials);

            return new JwtSecurityTokenHandler().WriteToken(token);
        }

        // Tạo Refresh Token (chuỗi ngẫu nhiên, bảo mật)
        private string GenerateRefreshToken()
        {
            var randomBytes = new byte[64];
            using var rng = RandomNumberGenerator.Create();
            rng.GetBytes(randomBytes);
            return Convert.ToBase64String(randomBytes);
        }

        // Lưu Refresh Token vào file JSON
        private void SaveRefreshToken(JsonFileService fileService, string token, int userId)
        {
            var tokens = fileService.GetData<RefreshToken>(_refreshTokensPath);
            tokens.Add(new RefreshToken
            {
                Token = token,
                UserId = userId,
                ExpiresAt = DateTime.UtcNow.AddDays(7), // Refresh token sống 7 ngày
                CreatedAt = DateTime.UtcNow
            });
            fileService.SaveData(_refreshTokensPath, tokens);
        }
    }

    public class RegisterRequest
    {
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
        public string FullName { get; set; } = string.Empty;
    }

    public class ChangePasswordRequest
    {
        public string CurrentPassword { get; set; } = string.Empty;
        public string NewPassword { get; set; } = string.Empty;
    }
}