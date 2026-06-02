using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using danentang.Models;
using danentang.Services.Cinema;

namespace danentang.Controllers
{
    /// <summary>
    /// Controller quản lý phim - CRUD thông tin phim chiếu rạp.
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class MovieController : ControllerBase
    {
        private readonly IMovieRepository _repo;

        public MovieController(IMovieRepository repo) { _repo = repo; }

        /// <summary>
        /// GET: api/movie - Lấy danh sách phim, hỗ trợ lọc theo trạng thái (NowShowing, ComingSoon, Ended).
        /// </summary>
        [HttpGet]
        public async Task<IActionResult> GetAll([FromQuery] string? status = null)
        {
            var list = await _repo.GetAllAsync(status);
            return Ok(list);
        }

        /// <summary>
        /// GET: api/movie/{id} - Lấy chi tiết phim theo ID.
        /// </summary>
        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var m = await _repo.GetByIdAsync(id);
            if (m == null) return NotFound();
            return Ok(m);
        }

        /// <summary>
        /// POST: api/movie - Thêm phim mới vào hệ thống.
        /// </summary>
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] Movie movie)
        {
            var created = await _repo.CreateAsync(movie);
            return Ok(created);
        }

        /// <summary>
        /// PUT: api/movie/{id} - Cập nhật thông tin phim theo ID.
        /// </summary>
        [HttpPut("{id}")]
        public async Task<IActionResult> Update(int id, [FromBody] Movie movie)
        {
            var updated = await _repo.UpdateAsync(id, movie);
            if (updated == null) return NotFound();
            return Ok(updated);
        }

        /// <summary>
        /// DELETE: api/movie/{id} - Xóa phim theo ID.
        /// </summary>
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var success = await _repo.DeleteAsync(id);
            if (!success) return NotFound();
            return Ok(new { message = "Đã xóa phim." });
        }
    }
}
