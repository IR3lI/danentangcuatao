using System.Text.Json;
using danentang.Models;

namespace danentang.Services
{
    /// <summary>
    /// Service đọc/ghi dữ liệu JSON - thay thế database cho mục đích demo.
    /// Dữ liệu được lưu trữ dưới dạng file JSON trong thư mục data/.
    /// </summary>
    public class JsonFileService
    {
        /// <summary>
        /// Đọc danh sách đối tượng kiểu T từ file JSON.
        /// Nếu file chưa tồn tại, trả về danh sách rỗng.
        /// </summary>
        /// <typeparam name="T">Kiểu dữ liệu (vd: Movie, Room, Booking...)</typeparam>
        /// <param name="filePath">Đường dẫn file JSON (vd: "data/movies.json")</param>
        /// <returns>Danh sách đối tượng đọc được từ file</returns>
        public List<T> GetData<T>(string filePath)
        {
            if (!File.Exists(filePath)) return new List<T>();
            var json = File.ReadAllText(filePath);
            return JsonSerializer.Deserialize<List<T>>(json) ?? new List<T>();
        }

        /// <summary>
        /// Ghi danh sách đối tượng kiểu T ra file JSON (ghi đè toàn bộ).
        /// Tự động format JSON đẹp (WriteIndented = true).
        /// </summary>
        /// <typeparam name="T">Kiểu dữ liệu</typeparam>
        /// <param name="filePath">Đường dẫn file JSON</param>
        /// <param name="data">Danh sách dữ liệu cần ghi</param>
        public void SaveData<T>(string filePath, List<T> data)
        {
            var json = JsonSerializer.Serialize(data, new JsonSerializerOptions { WriteIndented = true });
            File.WriteAllText(filePath, json);
        }
    }
}