using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using System.Text.Json;
using danentang.Services;

/// <summary>
/// Controller quản lý chấm công nhân viên (Check-in / Check-out).
/// Yêu cầu xác thực JWT để sử dụng.
/// </summary>
[Route("api/[controller]")]
[ApiController]
[Authorize]
public class AttendanceController : ControllerBase
{
    private readonly JsonFileService _fileService;
    private readonly string _path = "attendance.json";

    public AttendanceController(JsonFileService fileService)
    {
        _fileService = fileService;
    }

    /// <summary>
    /// POST: api/attendance/check-in
    /// Ghi nhận thời điểm nhân viên bắt đầu ca làm việc.
    /// Kiểm tra nếu nhân viên chưa check-out ca trước thì không cho check-in.
    /// </summary>
    [HttpPost("check-in")]
    public IActionResult CheckIn([FromBody] CheckInRequest request)
    {
        var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier).Value);

        // Dùng Service để lấy dữ liệu
        var list = _fileService.GetData<Attendance>(_path);

        if (list.Any(a => a.EmployeeID == userId && a.CheckOutTime == null))
            return BadRequest("Bạn chưa Check-out ca trước!");

        var entry = new Attendance
        {
            AttendanceID = list.Count + 1,
            EmployeeID = userId,
            ShiftID = request.ShiftID,
            CheckInMethod = request.Method,
            CheckInTime = DateTime.Now
        };

        list.Add(entry);

        // Dùng Service để lưu dữ liệu
        _fileService.SaveData(_path, list);

        return Ok(entry);
    }

    /// <summary>
    /// POST: api/attendance/check-out
    /// Ghi nhận thời điểm nhân viên kết thúc ca làm việc.
    /// Tự động tính tổng số giờ làm việc dựa trên thời gian check-in và check-out.
    /// </summary>
    [HttpPost("check-out")]
    public IActionResult CheckOut()
    {
        var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier).Value);
        var list = _fileService.GetData<Attendance>(_path);

        var attendance = list.LastOrDefault(a => a.EmployeeID == userId && a.CheckOutTime == null);
        if (attendance == null) return BadRequest("Không thấy lượt vào!");

        attendance.CheckOutTime = DateTime.Now;
        var diff = attendance.CheckOutTime.Value - attendance.CheckInTime;

        // Tính toán: $$TotalHours = \frac{Minutes}{60}$$
        attendance.TotalHours = (decimal)Math.Round(diff.TotalHours, 2);

        _fileService.SaveData(_path, list);
        return Ok(attendance);
    }
}