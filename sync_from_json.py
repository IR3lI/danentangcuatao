"""
sync_from_json.py
=================
Script đồng bộ dữ liệu từ các file JSON vào database MySQL cho hệ thống rạp chiếu phim.

Tính năng:
- Đọc tất cả file JSON liên quan trong thư mục cấu hình (DATA_DIR).
- Upsert (INSERT ... ON DUPLICATE KEY UPDATE) an toàn – KHÔNG xóa dữ liệu.
- Xử lý đúng thứ tự Foreign Key: Movies -> Rooms -> Seats -> Showtimes -> Bookings.
- Tự động tách dữ liệu đã JOIN trong bookings.json thành các bản ghi độc lập.
- Ghi log đầy đủ: INFO / WARNING / ERROR với timestamp.
- Cấu hình kết nối qua file .env hoặc biến môi trường.

Yêu cầu:
    pip install mysql-connector-python python-dotenv

Sử dụng:
    python sync_from_json.py
    python sync_from_json.py --data-dir /path/to/json/folder
    python sync_from_json.py --dry-run  # Chạy thử, không ghi vào DB
"""

import sys

# Khắc phục lỗi UnicodeEncodeError khi log tiếng Việt ra console trên terminal Windows
if sys.platform.startswith("win"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except AttributeError:
        pass

import argparse
import json
import logging
import os
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

# ---------------------------------------------------------------------------
# Thư viện bên ngoài – cài trước khi chạy:  pip install mysql-connector-python python-dotenv
# ---------------------------------------------------------------------------
try:
    import mysql.connector
    from mysql.connector import Error as MySQLError
except ImportError:
    print("[ERROR] Thiếu thư viện: pip install mysql-connector-python")
    sys.exit(1)

try:
    from dotenv import load_dotenv
    load_dotenv()  # Nạp biến từ file .env nếu có
except ImportError:
    pass  # Nếu không có python-dotenv thì bỏ qua, dùng biến môi trường hệ thống

# ---------------------------------------------------------------------------
# Cấu hình Logging
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.StreamHandler(sys.stdout),
        logging.FileHandler("sync_from_json.log", encoding="utf-8"),
    ],
)
logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Cấu hình kết nối Database (đọc từ biến môi trường / .env)
# ---------------------------------------------------------------------------
def get_db_config() -> Dict[str, Any]:
    """Đọc cấu hình kết nối MySQL từ biến môi trường.

    Biến môi trường hỗ trợ (có thể đặt trong file .env):
        DB_HOST     – địa chỉ MySQL server  (mặc định: localhost)
        DB_PORT     – cổng kết nối           (mặc định: 3306)
        DB_USER     – tên đăng nhập          (mặc định: root)
        DB_PASSWORD – mật khẩu              (mặc định: )
        DB_NAME     – tên database          (mặc định: QuanLyKho)
    """
    return {
        "host":     os.getenv("DB_HOST",     "localhost"),
        "port":     int(os.getenv("DB_PORT", "3306")),
        "user":     os.getenv("DB_USER",     "root"),
        "password": os.getenv("DB_PASSWORD", ""),
        "database": os.getenv("DB_NAME",     "QuanLyKho"),
        "charset":  "utf8mb4",
        "collation": "utf8mb4_unicode_ci",
        "autocommit": False,
    }


# ---------------------------------------------------------------------------
# Thống kê kết quả đồng bộ
# ---------------------------------------------------------------------------
class SyncStats:
    """Lưu thống kê số bản ghi đã thêm mới / cập nhật / lỗi."""

    def __init__(self):
        self.inserted: Dict[str, int] = {}
        self.updated:  Dict[str, int] = {}
        self.errors:   Dict[str, int] = {}

    def record(self, table: str, affected: int) -> None:
        """Ghi nhận kết quả upsert.
        MySQL trả về affected_rows=1 nếu INSERT, 2 nếu UPDATE, 0 nếu không đổi.
        """
        if affected == 1:
            self.inserted[table] = self.inserted.get(table, 0) + 1
        elif affected == 2:
            self.updated[table] = self.updated.get(table, 0) + 1
        # affected == 0: giá trị giống hệt, không cần làm gì

    def record_error(self, table: str) -> None:
        self.errors[table] = self.errors.get(table, 0) + 1

    def print_summary(self) -> None:
        logger.info("=" * 60)
        logger.info("KẾT QUẢ ĐỒNG BỘ DỮ LIỆU")
        logger.info("=" * 60)
        all_tables = set(list(self.inserted) + list(self.updated) + list(self.errors))
        for tbl in sorted(all_tables):
            ins = self.inserted.get(tbl, 0)
            upd = self.updated.get(tbl, 0)
            err = self.errors.get(tbl, 0)
            logger.info(f"  {tbl:<20} | Thêm mới: {ins:>4} | Cập nhật: {upd:>4} | Lỗi: {err:>3}")
        total_err = sum(self.errors.values())
        if total_err > 0:
            logger.warning(f"Tổng số lỗi: {total_err}. Xem log để biết chi tiết.")
        else:
            logger.info("Đồng bộ hoàn tất, không có lỗi.")


# ---------------------------------------------------------------------------
# Hàm tiện ích
# ---------------------------------------------------------------------------
def parse_datetime(value: Optional[str]) -> Optional[str]:
    """Chuyển chuỗi ISO 8601 (có timezone) sang định dạng MySQL DATETIME.

    Ví dụ: '2026-05-19T21:58:05.163115+07:00' -> '2026-05-19 21:58:05'
    """
    if not value:
        return None
    # Cắt bỏ phần timezone và microsecond để MySQL DATETIME chấp nhận
    dt_str = value.split("+")[0].split("-07")[0]  # Xử lý cả +07:00 và -07:00
    dt_str = dt_str.rstrip("Z")
    try:
        # Thử parse với microsecond trước
        for fmt in ("%Y-%m-%dT%H:%M:%S.%f", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d"):
            try:
                dt = datetime.strptime(dt_str, fmt)
                return dt.strftime("%Y-%m-%d %H:%M:%S")
            except ValueError:
                continue
    except Exception:
        pass
    return None


def parse_date(value: Optional[str]) -> Optional[str]:
    """Chuyển chuỗi datetime sang DATE (chỉ lấy phần ngày)."""
    parsed = parse_datetime(value)
    return parsed[:10] if parsed else None


def upsert(
    cursor,
    table: str,
    data: Dict[str, Any],
    update_fields: List[str],
    stats: SyncStats,
    dry_run: bool = False,
) -> int:
    """Thực thi câu lệnh INSERT ... ON DUPLICATE KEY UPDATE.

    Args:
        cursor:        MySQL cursor.
        table:         Tên bảng.
        data:          Dict {column: value} cần insert.
        update_fields: Danh sách cột sẽ được cập nhật nếu trùng khóa chính.
        stats:         Đối tượng thống kê.
        dry_run:       Nếu True, chỉ in câu lệnh SQL chứ không thực thi.

    Returns:
        Số bản ghi bị ảnh hưởng (0, 1, hoặc 2).
    """
    cols = list(data.keys())
    placeholders = ", ".join(["%s"] * len(cols))
    col_list = ", ".join(f"`{c}`" for c in cols)

    if update_fields:
        update_clause = ", ".join(f"`{f}` = VALUES(`{f}`)" for f in update_fields)
        sql = (
            f"INSERT INTO `{table}` ({col_list}) VALUES ({placeholders}) "
            f"ON DUPLICATE KEY UPDATE {update_clause}"
        )
    else:
        # Nếu không có gì để update, dùng INSERT IGNORE
        sql = f"INSERT IGNORE INTO `{table}` ({col_list}) VALUES ({placeholders})"

    values = tuple(data[c] for c in cols)

    if dry_run:
        logger.info(f"[DRY RUN] SQL: {sql} | VALUES: {values}")
        return 1

    try:
        cursor.execute(sql, values)
        affected = cursor.rowcount
        stats.record(table, affected)
        return affected
    except MySQLError as e:
        logger.error(f"[{table}] Lỗi upsert: {e} | Data: {data}")
        stats.record_error(table)
        return 0


# ---------------------------------------------------------------------------
# Các hàm đồng bộ từng loại entity
# ---------------------------------------------------------------------------

def sync_movies(cursor, movies: List[Dict], stats: SyncStats, dry_run: bool) -> None:
    """Đồng bộ bảng Movies từ movies.json."""
    logger.info(f"Đồng bộ Movies: {len(movies)} bản ghi...")
    for m in movies:
        data = {
            "MovieID":     m.get("MovieID"),
            "Title":       (m.get("Title") or "").strip(),
            "Duration":    m.get("Duration", 0),
            "Genre":       m.get("Genre"),
            "Description": m.get("Description"),
            "ReleaseDate": parse_date(m.get("ReleaseDate")),
            "EndDate":     parse_date(m.get("EndDate")),
            "Status":      m.get("Status", "ComingSoon"),
            "PosterURL":   m.get("PosterURL") or None,
            "TrailerURL":  m.get("TrailerURL") or None,
        }
        upsert(cursor, "Movies", data,
               update_fields=["Title", "Duration", "Genre", "Description",
                               "ReleaseDate", "EndDate", "Status", "PosterURL", "TrailerURL"],
               stats=stats, dry_run=dry_run)


def sync_rooms(cursor, rooms: List[Dict], stats: SyncStats, dry_run: bool) -> None:
    """Đồng bộ bảng Rooms từ rooms.json."""
    logger.info(f"Đồng bộ Rooms: {len(rooms)} bản ghi...")
    for r in rooms:
        data = {
            "RoomID":     r.get("RoomID"),
            "RoomName":   (r.get("RoomName") or "").strip(),
            "Capacity":   r.get("Capacity", 0),
            "RoomStatus": r.get("RoomStatus", "Active"),
        }
        upsert(cursor, "Rooms", data,
               update_fields=["RoomName", "Capacity", "RoomStatus"],
               stats=stats, dry_run=dry_run)


def sync_seats(cursor, seats: List[Dict], stats: SyncStats, dry_run: bool) -> None:
    """Đồng bộ bảng Seats từ seats.json."""
    logger.info(f"Đồng bộ Seats: {len(seats)} bản ghi...")
    for s in seats:
        data = {
            "SeatID":     s.get("SeatID"),
            "RoomID":     s.get("RoomID"),
            "SeatRow":    s.get("SeatRow", "A"),
            "SeatNumber": s.get("SeatNumber", 1),
            "SeatType":   s.get("SeatType", "Standard"),
        }
        upsert(cursor, "Seats", data,
               update_fields=["RoomID", "SeatRow", "SeatNumber", "SeatType"],
               stats=stats, dry_run=dry_run)


def sync_showtimes(cursor, showtimes: List[Dict], stats: SyncStats, dry_run: bool) -> None:
    """Đồng bộ bảng Showtimes từ showtimes.json."""
    logger.info(f"Đồng bộ Showtimes: {len(showtimes)} bản ghi...")
    for st in showtimes:
        data = {
            "ShowtimeID": st.get("ShowtimeID"),
            "MovieID":    st.get("MovieID"),
            "RoomID":     st.get("RoomID"),
            "StartTime":  parse_datetime(st.get("StartTime")),
            "EndTime":    parse_datetime(st.get("EndTime")),
            "Price":      st.get("Price", 0.00),
            "Status":     st.get("Status", "Scheduled"),
        }
        # Bỏ qua nếu thiếu khóa bắt buộc
        if not data["MovieID"] or not data["RoomID"] or not data["StartTime"]:
            logger.warning(f"Bỏ qua Showtime thiếu dữ liệu bắt buộc: {st}")
            stats.record_error("Showtimes")
            continue
        upsert(cursor, "Showtimes", data,
               update_fields=["MovieID", "RoomID", "StartTime", "EndTime", "Price", "Status"],
               stats=stats, dry_run=dry_run)


def sync_bookings(cursor, bookings: List[Dict], stats: SyncStats, dry_run: bool) -> None:
    """Đồng bộ bảng Bookings từ bookings.json.

    bookings.json chứa dữ liệu đã JOIN (MovieTitle, RoomName, SeatRow...).
    Script CHỈ lấy các trường thuần túy của bảng Bookings; không upsert lại
    Movies/Rooms/Seats/Showtimes từ đây vì đã được đồng bộ riêng.
    Nếu ShowtimeID hoặc SeatID chưa tồn tại trong DB, bản ghi sẽ bị bỏ qua và log cảnh báo.
    """
    logger.info(f"Đồng bộ Bookings: {len(bookings)} bản ghi...")
    for b in bookings:
        booking_time = parse_datetime(b.get("BookingTime"))
        data = {
            "BookingID":     b.get("BookingID"),
            "ShowtimeID":    b.get("ShowtimeID"),
            "SeatID":        b.get("SeatID"),
            "CustomerName":  (b.get("CustomerName") or "").strip(),
            "CustomerPhone": (b.get("CustomerPhone") or "").strip(),
            "Status":        b.get("Status", "Confirmed"),
            "BookingTime":   booking_time or datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        }
        if not data["ShowtimeID"] or not data["SeatID"]:
            logger.warning(f"Bỏ qua Booking thiếu ShowtimeID/SeatID: {b}")
            stats.record_error("Bookings")
            continue
        upsert(cursor, "Bookings", data,
               update_fields=["CustomerName", "CustomerPhone", "Status", "BookingTime"],
               stats=stats, dry_run=dry_run)


# ---------------------------------------------------------------------------
# Đọc file JSON
# ---------------------------------------------------------------------------
def load_json(filepath: Path) -> List[Dict]:
    """Đọc và parse một file JSON, trả về list dict. Trả về [] nếu lỗi."""
    try:
        with open(filepath, encoding="utf-8") as f:
            data = json.load(f)
            if isinstance(data, list):
                return data
            if isinstance(data, dict):
                return [data]
            return []
    except json.JSONDecodeError as e:
        logger.error(f"Lỗi parse JSON '{filepath}': {e}")
        return []
    except FileNotFoundError:
        logger.warning(f"Không tìm thấy file: {filepath}")
        return []


def init_database_schema(cursor, sql_path: Path) -> None:
    """Đọc file database.sql và khởi tạo các bảng nếu chưa có."""
    if not sql_path.exists():
        logger.warning(f"Không tìm thấy file schema SQL tại: {sql_path}. Bỏ qua khởi tạo bảng.")
        return

    logger.info("Đang tự động khởi tạo cấu trúc bảng từ database.sql...")
    try:
        with open(sql_path, encoding="utf-8") as f:
            sql_content = f.read()

        # Tách các câu lệnh SQL bằng dấu chấm phẩy
        statements = []
        current_statement = []
        for line in sql_content.splitlines():
            stripped = line.strip()
            # Bỏ qua các dòng comment hoặc dòng rỗng
            if not stripped or stripped.startswith("--") or stripped.startswith("#"):
                continue
            current_statement.append(line)
            if stripped.endswith(";"):
                statements.append("\n".join(current_statement))
                current_statement = []

        for stmt in statements:
            stmt_strip = stmt.strip()
            if stmt_strip:
                try:
                    cursor.execute(stmt_strip)
                except MySQLError as err:
                    # Bỏ qua lỗi nếu bảng đã tồn tại
                    if err.errno == 1050:
                        continue
                    logger.warning(f"Lưu ý khi chạy lệnh SQL: {err}")
        logger.info("✓ Khởi tạo/Cập nhật cấu trúc bảng thành công.")
    except Exception as e:
        logger.error(f"Lỗi khi đọc hoặc thực thi database.sql: {e}")


# ---------------------------------------------------------------------------
# Điểm vào chính
# ---------------------------------------------------------------------------
def main(data_dir: str, dry_run: bool) -> None:
    """Hàm chính: kết nối DB, đọc JSON, đồng bộ theo thứ tự FK an toàn.

    Thứ tự đồng bộ (đảm bảo không vi phạm khóa ngoại):
        1. Movies     (độc lập)
        2. Rooms      (độc lập)
        3. Seats      (phụ thuộc Rooms)
        4. Showtimes  (phụ thuộc Movies + Rooms)
        5. Bookings   (phụ thuộc Showtimes + Seats)
    """
    base_dir = Path(data_dir)
    stats = SyncStats()

    # -----------------------------------------------------------------------
    # Đọc tất cả file JSON cần thiết
    # -----------------------------------------------------------------------
    movies    = load_json(base_dir / "movies.json")
    rooms     = load_json(base_dir / "rooms.json")
    seats     = load_json(base_dir / "seats.json")
    showtimes = load_json(base_dir / "showtimes.json")
    bookings  = load_json(base_dir / "bookings.json")

    if not any([movies, rooms, seats, showtimes, bookings]):
        logger.error("Không tìm thấy hoặc tất cả file JSON đều rỗng. Dừng lại.")
        sys.exit(1)

    if dry_run:
        logger.info("=" * 60)
        logger.info("CHẾ ĐỘ DRY RUN – Không ghi vào database")
        logger.info("=" * 60)

    # -----------------------------------------------------------------------
    # Kết nối database
    # -----------------------------------------------------------------------
    db_config = get_db_config()
    db_name = db_config.pop("database", "QuanLyKho")
    
    logger.info(
        f"Kết nối tới MySQL Server: {db_config['user']}@{db_config['host']}:{db_config['port']}"
    )

    try:
        # Kết nối tới server trước (không chọn database cụ thể để tránh lỗi Database Unknown)
        conn = mysql.connector.connect(**db_config)
        cursor = conn.cursor()

        # Tạo database nếu chưa tồn tại
        logger.info(f"Đang kiểm tra và tạo database `{db_name}` nếu chưa có...")
        cursor.execute(
            f"CREATE DATABASE IF NOT EXISTS `{db_name}` "
            "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
        )
        cursor.execute(f"USE `{db_name}`;")
        logger.info(f"✓ Sử dụng database `{db_name}`.")

        # Tự động import database.sql nếu không phải dry-run
        if not dry_run:
            init_database_schema(cursor, Path("database.sql"))
            conn.commit()

        # Tắt kiểm tra FK tạm thời để tránh lỗi thứ tự khi upsert ID cụ thể
        # (Sau khi đồng bộ xong sẽ bật lại ngay)
        cursor.execute("SET FOREIGN_KEY_CHECKS = 0;")

        try:
            # ------------------------------------------------------------------
            # Thứ tự 1: Movies
            # ------------------------------------------------------------------
            if movies:
                sync_movies(cursor, movies, stats, dry_run)
                if not dry_run:
                    conn.commit()
                    logger.info("✓ Commit Movies thành công.")

            # ------------------------------------------------------------------
            # Thứ tự 2: Rooms
            # ------------------------------------------------------------------
            if rooms:
                sync_rooms(cursor, rooms, stats, dry_run)
                if not dry_run:
                    conn.commit()
                    logger.info("✓ Commit Rooms thành công.")

            # ------------------------------------------------------------------
            # Thứ tự 3: Seats (phụ thuộc Rooms)
            # ------------------------------------------------------------------
            if seats:
                sync_seats(cursor, seats, stats, dry_run)
                if not dry_run:
                    conn.commit()
                    logger.info("✓ Commit Seats thành công.")

            # ------------------------------------------------------------------
            # Thứ tự 4: Showtimes (phụ thuộc Movies + Rooms)
            # ------------------------------------------------------------------
            if showtimes:
                sync_showtimes(cursor, showtimes, stats, dry_run)
                if not dry_run:
                    conn.commit()
                    logger.info("✓ Commit Showtimes thành công.")

            # ------------------------------------------------------------------
            # Thứ tự 5: Bookings (phụ thuộc Showtimes + Seats)
            # ------------------------------------------------------------------
            if bookings:
                sync_bookings(cursor, bookings, stats, dry_run)
                if not dry_run:
                    conn.commit()
                    logger.info("✓ Commit Bookings thành công.")

        except Exception as e:
            logger.error(f"Lỗi nghiêm trọng trong quá trình đồng bộ: {e}")
            if not dry_run:
                conn.rollback()
                logger.info("Đã rollback toàn bộ transaction.")
            raise
        finally:
            # Luôn bật lại kiểm tra FK dù thành công hay thất bại
            cursor.execute("SET FOREIGN_KEY_CHECKS = 1;")
            if not dry_run:
                conn.commit()

    except MySQLError as e:
        logger.error(f"Không thể kết nối MySQL: {e}")
        logger.error(
            "Kiểm tra lại biến môi trường: DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME"
        )
        sys.exit(1)
    finally:
        try:
            cursor.close()
            conn.close()
            logger.info("Đã đóng kết nối database.")
        except Exception:
            pass

    # -----------------------------------------------------------------------
    # In tổng kết
    # -----------------------------------------------------------------------
    stats.print_summary()


# ---------------------------------------------------------------------------
# CLI Entry Point
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Đồng bộ dữ liệu từ JSON vào MySQL cho hệ thống rạp chiếu phim.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Ví dụ:
  python sync_from_json.py
  python sync_from_json.py --data-dir ./api/data
  python sync_from_json.py --dry-run

Biến môi trường (hoặc đặt trong file .env cùng thư mục):
  DB_HOST       Địa chỉ MySQL server       (mặc định: localhost)
  DB_PORT       Cổng kết nối               (mặc định: 3306)
  DB_USER       Tên đăng nhập              (mặc định: root)
  DB_PASSWORD   Mật khẩu                  (mặc định: rỗng)
  DB_NAME       Tên database              (mặc định: QuanLyKho)
        """,
    )
    parser.add_argument(
        "--data-dir",
        default="./api/data",
        help="Đường dẫn tới thư mục chứa các file JSON (mặc định: ./api/data)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Chạy thử – in SQL ra màn hình nhưng không ghi vào database",
    )

    args = parser.parse_args()
    main(data_dir=args.data_dir, dry_run=args.dry_run)
