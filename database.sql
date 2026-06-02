-- 1. Tạo Database và sử dụng
CREATE DATABASE IF NOT EXISTS QuanLyKho
CHARACTER SET utf8mb4 
COLLATE utf8mb4_unicode_ci;

USE QuanLyKho;

-- 2. Bảng Danh mục (Category)
CREATE TABLE Category (
    CategoryID INT PRIMARY KEY AUTO_INCREMENT,
    CategoryName VARCHAR(100) NOT NULL UNIQUE
);

-- 3. Bảng Nguyên vật liệu (RawMaterial)
CREATE TABLE RawMaterial (
    MaterialID INT PRIMARY KEY AUTO_INCREMENT,
    MaterialName VARCHAR(255) NOT NULL UNIQUE,
    CategoryID INT,
    Unit VARCHAR(50) NOT NULL, -- Đơn vị tính
    MinStockLevel DECIMAL(10, 2) DEFAULT 0, -- Mức tồn kho tối thiểu
    FOREIGN KEY (CategoryID) REFERENCES Category(CategoryID) ON DELETE SET NULL
);

-- 4. Bảng Kho (Warehouse)
CREATE TABLE Warehouse (
    WarehouseID INT PRIMARY KEY AUTO_INCREMENT,
    WarehouseName VARCHAR(100) NOT NULL UNIQUE,
    Location VARCHAR(255)
);

-- 5. Bảng Nhà cung cấp (Supplier)
CREATE TABLE Supplier (
    SupplierID INT PRIMARY KEY AUTO_INCREMENT,
    SupplierName VARCHAR(255) NOT NULL,
    ContactPerson VARCHAR(100),
    Phone VARCHAR(20),
    Email VARCHAR(100),
    PriorityLevel INT DEFAULT 1 -- Mức độ ưu tiên
);

-- 6. Bảng Nhân viên (Employee)
CREATE TABLE Employee (
    EmployeeID INT PRIMARY KEY AUTO_INCREMENT,
    FullName VARCHAR(150) NOT NULL,
    DateOfBirth DATE,
    Address VARCHAR(255),
    Phone VARCHAR(20),
    Salary DECIMAL(12, 2) DEFAULT 0
);

-- 7. Bảng Tài khoản người dùng (UserAccount)
-- Lưu ý: Role chứa tiếng Việt nên cần collation utf8mb4
CREATE TABLE UserAccount (
    UserID INT PRIMARY KEY AUTO_INCREMENT,
    Username VARCHAR(50) NOT NULL UNIQUE,
    PasswordHash VARCHAR(255) NOT NULL,
    Role ENUM('Lãnh đạo', 'Nhân viên kho') NOT NULL, 
    EmployeeID INT UNIQUE,
    FOREIGN KEY (EmployeeID) REFERENCES Employee(EmployeeID) ON DELETE CASCADE
);

-- 8. Bảng Phiếu Kho (InventoryVoucher) - Dùng chung cho Nhập và Xuất
CREATE TABLE InventoryVoucher (
    VoucherID INT PRIMARY KEY AUTO_INCREMENT,
    VoucherCode VARCHAR(50) UNIQUE, -- Mã phiếu (ví dụ: PN001, PX001)
    VoucherType ENUM('Nhap', 'Xuat') NOT NULL,
    VoucherDate DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    EmployeeID INT,
    SupplierID INT, -- Có thể NULL nếu là phiếu xuất
    TotalAmount DECIMAL(12, 2) DEFAULT 0,
    Notes TEXT,
    FOREIGN KEY (EmployeeID) REFERENCES Employee(EmployeeID),
    FOREIGN KEY (SupplierID) REFERENCES Supplier(SupplierID)
);

-- 9. Bảng Chi tiết phiếu (VoucherDetail)
CREATE TABLE VoucherDetail (
    VoucherDetailID INT PRIMARY KEY AUTO_INCREMENT,
    VoucherID INT,
    MaterialID INT,
    Quantity DECIMAL(10, 2) NOT NULL,
    UnitPrice DECIMAL(10, 2) NOT NULL,
    FOREIGN KEY (VoucherID) REFERENCES InventoryVoucher(VoucherID) ON DELETE CASCADE,
    FOREIGN KEY (MaterialID) REFERENCES RawMaterial(MaterialID)
);

-- 10. Bảng Lô hàng (BatchLot) - Quản lý hạn sử dụng
CREATE TABLE BatchLot (
    LotID INT PRIMARY KEY AUTO_INCREMENT,
    MaterialID INT,
    VoucherID INT, -- Liên kết với phiếu nhập sinh ra lô này
    WarehouseID INT,
    QuantityIn DECIMAL(10, 2) NOT NULL, -- Số lượng ban đầu nhập
    ImportPrice DECIMAL(10, 2) NOT NULL,
    ManufactureDate DATE,
    ExpiryDate DATE,
    FOREIGN KEY (MaterialID) REFERENCES RawMaterial(MaterialID),
    FOREIGN KEY (VoucherID) REFERENCES InventoryVoucher(VoucherID),
    FOREIGN KEY (WarehouseID) REFERENCES Warehouse(WarehouseID)
);

-- 11. Bảng Tồn kho (InventoryStock)
-- Tổng hợp số lượng tồn theo từng kho và vật liệu
CREATE TABLE InventoryStock (
    MaterialID INT,
    WarehouseID INT,
    CurrentStock DECIMAL(10, 2) NOT NULL DEFAULT 0,
    PRIMARY KEY (MaterialID, WarehouseID),
    FOREIGN KEY (MaterialID) REFERENCES RawMaterial(MaterialID),
    FOREIGN KEY (WarehouseID) REFERENCES Warehouse(WarehouseID)
);

-- =============================================================
-- MODULE: QUẢN LÝ RẠP CHIẾU PHIM
-- Thiết kế schema chuẩn hóa 3NF từ dữ liệu JSON hiện có.
-- Thứ tự tạo bảng đảm bảo không vi phạm khóa ngoại:
--   Movies -> Rooms -> Seats -> Showtimes -> Bookings
-- =============================================================
-- Tạo database và sử dụng


-- 12. Bảng Phim (Movies)
-- Lưu thông tin phim: tên, thời lượng, ngày phát hành/kết thúc, trạng thái.
CREATE TABLE IF NOT EXISTS Movies (
    MovieID      INT PRIMARY KEY AUTO_INCREMENT,
    Title        VARCHAR(255)  NOT NULL,
    Duration     INT           NOT NULL COMMENT 'Thời lượng phim (phút)',
    Genre        VARCHAR(255)  DEFAULT NULL COMMENT 'Thể loại, vd: Hành động, Hoạt hình',
    Description  TEXT          DEFAULT NULL,
    ReleaseDate  DATE          DEFAULT NULL,
    EndDate      DATE          DEFAULT NULL,
    Status       ENUM('ComingSoon', 'NowShowing', 'Ended') NOT NULL DEFAULT 'ComingSoon',
    PosterURL    VARCHAR(500)  DEFAULT NULL,
    TrailerURL   VARCHAR(500)  DEFAULT NULL,
    CreatedAt    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_movies_status (Status),
    INDEX idx_movies_release (ReleaseDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Danh sách các bộ phim đang và sắp chiếu';

-- 13. Bảng Phòng chiếu (Rooms)
-- Lưu thông tin phòng: tên, sức chứa, trạng thái hoạt động.
CREATE TABLE IF NOT EXISTS Rooms (
    RoomID      INT PRIMARY KEY AUTO_INCREMENT,
    RoomName    VARCHAR(100)  NOT NULL UNIQUE COMMENT 'Tên phòng, vd: Phòng 1 - Standard',
    Capacity    INT           NOT NULL DEFAULT 0 COMMENT 'Tổng số ghế trong phòng',
    RoomStatus  ENUM('Active', 'Inactive', 'Maintenance') NOT NULL DEFAULT 'Active',
    CreatedAt   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_rooms_status (RoomStatus)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Danh sách phòng chiếu phim';

-- 14. Bảng Ghế (Seats)
-- Mỗi ghế thuộc một phòng, xác định bởi hàng + số ghế + loại ghế.
-- UNIQUE (RoomID, SeatRow, SeatNumber) đảm bảo không trùng vị trí trong cùng phòng.
CREATE TABLE IF NOT EXISTS Seats (
    SeatID      INT PRIMARY KEY AUTO_INCREMENT,
    RoomID      INT           NOT NULL,
    SeatRow     CHAR(2)       NOT NULL COMMENT 'Hàng ghế, vd: A, B, ..., G',
    SeatNumber  INT           NOT NULL COMMENT 'Số ghế trong hàng',
    SeatType    ENUM('Standard', 'VIP', 'Couple', 'IMAX') NOT NULL DEFAULT 'Standard',
    CreatedAt   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_seat_position (RoomID, SeatRow, SeatNumber),
    INDEX idx_seats_room (RoomID),
    INDEX idx_seats_type (SeatType),
    FOREIGN KEY (RoomID) REFERENCES Rooms(RoomID)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Danh sách ghế trong từng phòng chiếu';

-- 15. Bảng Suất chiếu (Showtimes)
-- Liên kết phim với phòng, có thời gian bắt đầu và kết thúc.
-- UNIQUE (RoomID, StartTime) đảm bảo một phòng không có 2 suất chiếu cùng giờ.
CREATE TABLE IF NOT EXISTS Showtimes (
    ShowtimeID  INT PRIMARY KEY AUTO_INCREMENT,
    MovieID     INT           NOT NULL,
    RoomID      INT           NOT NULL,
    StartTime   DATETIME      NOT NULL COMMENT 'Thời điểm bắt đầu chiếu',
    EndTime     DATETIME      NOT NULL COMMENT 'Thời điểm kết thúc chiếu',
    Price       DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT 'Giá vé mặc định cho suất này',
    Status      ENUM('Scheduled', 'Cancelled', 'Finished') NOT NULL DEFAULT 'Scheduled',
    CreatedAt   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_showtime_room_start (RoomID, StartTime),
    INDEX idx_showtimes_movie (MovieID),
    INDEX idx_showtimes_room (RoomID),
    INDEX idx_showtimes_start (StartTime),
    FOREIGN KEY (MovieID) REFERENCES Movies(MovieID)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    FOREIGN KEY (RoomID)  REFERENCES Rooms(RoomID)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Suất chiếu: ánh xạ phim - phòng - thời gian';

-- 16. Bảng Đặt vé (Bookings)
-- Mỗi booking = 1 ghế trong 1 suất chiếu của 1 khách hàng.
-- UNIQUE (ShowtimeID, SeatID) ngăn đặt trùng ghế trong cùng suất.
CREATE TABLE IF NOT EXISTS Bookings (
    BookingID     INT PRIMARY KEY AUTO_INCREMENT,
    ShowtimeID    INT           NOT NULL,
    SeatID        INT           NOT NULL,
    CustomerName  VARCHAR(150)  NOT NULL,
    CustomerPhone VARCHAR(20)   NOT NULL,
    Status        ENUM('Pending', 'Confirmed', 'Cancelled', 'CheckedIn') NOT NULL DEFAULT 'Pending',
    BookingTime   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Thời điểm đặt vé',
    TotalPrice    DECIMAL(10,2) DEFAULT NULL COMMENT 'Giá vé tại thời điểm đặt (lưu để tránh thay đổi giá sau)',
    Notes         TEXT          DEFAULT NULL,
    CreatedAt     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_booking_seat_showtime (ShowtimeID, SeatID),
    INDEX idx_bookings_showtime (ShowtimeID),
    INDEX idx_bookings_seat (SeatID),
    INDEX idx_bookings_phone (CustomerPhone),
    INDEX idx_bookings_status (Status),
    FOREIGN KEY (ShowtimeID) REFERENCES Showtimes(ShowtimeID)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    FOREIGN KEY (SeatID)     REFERENCES Seats(SeatID)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Vé đã đặt: ánh xạ khách hàng - ghế - suất chiếu';

-- 17. Bảng Tài khoản người dùng rạp phim (CinemaUsers)
-- Tách riêng với UserAccount (quản lý kho) để rõ ràng nghiệp vụ.
CREATE TABLE IF NOT EXISTS CinemaUsers (
    UserID        INT PRIMARY KEY AUTO_INCREMENT,
    Username      VARCHAR(50)   NOT NULL UNIQUE,
    PasswordHash  VARCHAR(255)  NOT NULL,
    FullName      VARCHAR(150)  DEFAULT NULL,
    Phone         VARCHAR(20)   DEFAULT NULL,
    Email         VARCHAR(100)  DEFAULT NULL,
    Role          ENUM('Admin', 'Staff', 'Customer') NOT NULL DEFAULT 'Staff',
    IsActive      TINYINT(1)    NOT NULL DEFAULT 1,
    CreatedAt     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_cinemausers_role (Role),
    INDEX idx_cinemausers_phone (Phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Tài khoản người dùng của hệ thống rạp chiếu phim';

-- =============================================================
-- VIEWS HỮU ÍCH (giúp truy vấn thông thường nhanh hơn)
-- =============================================================

-- View: Danh sách đặt vé kèm đầy đủ thông tin (tái tạo cấu trúc bookings.json)
CREATE OR REPLACE VIEW vw_BookingDetails AS
SELECT
    b.BookingID,
    b.ShowtimeID,
    b.SeatID,
    b.CustomerName,
    b.CustomerPhone,
    b.Status,
    b.BookingTime,
    b.TotalPrice,
    m.Title      AS MovieTitle,
    r.RoomName,
    s.SeatRow,
    s.SeatNumber,
    s.SeatType,
    st.StartTime,
    st.EndTime
FROM Bookings     b
JOIN Showtimes    st ON st.ShowtimeID = b.ShowtimeID
JOIN Movies       m  ON m.MovieID     = st.MovieID
JOIN Rooms        r  ON r.RoomID      = st.RoomID
JOIN Seats        s  ON s.SeatID      = b.SeatID;

-- View: Kiểm tra ghế còn trống theo suất chiếu
-- Sử dụng: SELECT * FROM vw_AvailableSeats WHERE ShowtimeID = ?;
CREATE OR REPLACE VIEW vw_AvailableSeats AS
SELECT
    st.ShowtimeID,
    m.Title      AS MovieTitle,
    r.RoomName,
    st.StartTime,
    s.SeatID,
    s.SeatRow,
    s.SeatNumber,
    s.SeatType,
    CASE WHEN b.BookingID IS NULL THEN 'Available' ELSE 'Booked' END AS SeatStatus
FROM Showtimes st
JOIN Movies    m  ON m.MovieID  = st.MovieID
JOIN Rooms     r  ON r.RoomID   = st.RoomID
JOIN Seats     s  ON s.RoomID   = st.RoomID
LEFT JOIN Bookings b
       ON b.ShowtimeID = st.ShowtimeID
      AND b.SeatID     = s.SeatID
      AND b.Status NOT IN ('Cancelled');

-- =============================================================
-- KẾT THÚC SCHEMA RẠP CHIẾU PHIM
-- =============================================================

-- =============================================================
-- MODULE: QUẢN LÝ THIẾT BỊ, KHO, BẢO TRÌ, ĐIỂM DANH, AUTH
-- =============================================================

-- Bảng Users (dành riêng cho authcontroller thay vì dùng UserAccount/CinemaUsers để tránh break logic cũ)
CREATE TABLE IF NOT EXISTS Users (
    Id INT PRIMARY KEY AUTO_INCREMENT,
    Email VARCHAR(255) NOT NULL UNIQUE,
    PasswordHash VARCHAR(255) NOT NULL,
    FullName VARCHAR(150) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bảng RefreshTokens
CREATE TABLE IF NOT EXISTS RefreshTokens (
    Token VARCHAR(255) PRIMARY KEY,
    UserId INT NOT NULL,
    ExpiresAt DATETIME NOT NULL,
    CreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    IsRevoked TINYINT(1) NOT NULL DEFAULT 0,
    FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bảng Attendances
CREATE TABLE IF NOT EXISTS Attendances (
    AttendanceID INT PRIMARY KEY AUTO_INCREMENT,
    EmployeeID INT NOT NULL,
    ShiftID INT NOT NULL,
    CheckInTime DATETIME NOT NULL,
    CheckOutTime DATETIME DEFAULT NULL,
    CheckInMethod VARCHAR(50) DEFAULT 'QR',
    TotalHours DECIMAL(5,2) DEFAULT 0.00
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bảng Equipments
CREATE TABLE IF NOT EXISTS Equipments (
    EquipmentID INT PRIMARY KEY AUTO_INCREMENT,
    EquipmentName VARCHAR(255) NOT NULL,
    Category VARCHAR(100) DEFAULT NULL,
    TechnicalSpecs TEXT DEFAULT NULL,
    Manufacturer VARCHAR(150) DEFAULT NULL,
    Unit VARCHAR(50) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bảng EquipmentSchedules
CREATE TABLE IF NOT EXISTS EquipmentSchedules (
    ScheduleID INT PRIMARY KEY AUTO_INCREMENT,
    EquipmentID INT NOT NULL,
    EquipmentName VARCHAR(255) DEFAULT NULL,
    LastMaintenanceDate DATETIME DEFAULT NULL,
    NextMaintenanceDate DATETIME DEFAULT NULL,
    MaintenanceIntervalDays INT DEFAULT 90,
    WarrantyExpiry DATETIME DEFAULT NULL,
    ShelfLifeExpiry DATETIME DEFAULT NULL,
    FOREIGN KEY (EquipmentID) REFERENCES Equipments(EquipmentID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bảng EquipmentStorages
CREATE TABLE IF NOT EXISTS EquipmentStorages (
    StorageID INT PRIMARY KEY AUTO_INCREMENT,
    EquipmentID INT NOT NULL,
    CurrentQuantity INT DEFAULT 0,
    ConditionStatus VARCHAR(50) DEFAULT 'Good',
    MinRequiredQuantity INT DEFAULT 1,
    WarehouseLocation VARCHAR(255) DEFAULT NULL,
    FOREIGN KEY (EquipmentID) REFERENCES Equipments(EquipmentID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bảng Incidents
CREATE TABLE IF NOT EXISTS Incidents (
    IncidentID INT PRIMARY KEY AUTO_INCREMENT,
    EmployeeID INT NOT NULL,
    EmployeeName VARCHAR(150) DEFAULT NULL,
    RoomID INT NOT NULL,
    RoomName VARCHAR(100) DEFAULT NULL,
    Description TEXT DEFAULT NULL,
    ReportedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    Status VARCHAR(50) DEFAULT 'Open',
    FOREIGN KEY (RoomID) REFERENCES Rooms(RoomID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bảng InventoryChecks
CREATE TABLE IF NOT EXISTS InventoryChecks (
    CheckID INT PRIMARY KEY AUTO_INCREMENT,
    EquipmentID INT NOT NULL,
    EquipmentName VARCHAR(255) DEFAULT NULL,
    SystemQuantity INT DEFAULT 0,
    ActualQuantity INT DEFAULT 0,
    Discrepancy INT DEFAULT 0,
    Notes TEXT DEFAULT NULL,
    CheckedByEmployeeID INT NOT NULL,
    CheckedByName VARCHAR(150) DEFAULT NULL,
    CheckDate DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (EquipmentID) REFERENCES Equipments(EquipmentID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bảng MaintenanceRequests
CREATE TABLE IF NOT EXISTS MaintenanceRequests (
    RequestID INT PRIMARY KEY AUTO_INCREMENT,
    EquipmentID INT NOT NULL,
    EquipmentName VARCHAR(255) DEFAULT NULL,
    ReportedByEmployeeID INT DEFAULT NULL,
    ReportedByName VARCHAR(150) NOT NULL,
    AssignedToEmployeeID INT DEFAULT NULL,
    AssignedToName VARCHAR(150) DEFAULT NULL,
    RequestType VARCHAR(50) DEFAULT 'Scheduled',
    Description TEXT DEFAULT NULL,
    Priority VARCHAR(50) DEFAULT 'Normal',
    Status VARCHAR(50) DEFAULT 'Pending',
    IncidentID INT DEFAULT NULL,
    CreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CompletedAt DATETIME DEFAULT NULL,
    FOREIGN KEY (EquipmentID) REFERENCES Equipments(EquipmentID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bảng MaintenanceLogs
CREATE TABLE IF NOT EXISTS MaintenanceLogs (
    LogID INT PRIMARY KEY AUTO_INCREMENT,
    RequestID INT NOT NULL,
    EmployeeID INT NOT NULL,
    EmployeeName VARCHAR(150) DEFAULT NULL,
    ActionTaken VARCHAR(100) DEFAULT NULL,
    Notes TEXT DEFAULT NULL,
    IsResolved TINYINT(1) DEFAULT 0,
    Timestamp DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (RequestID) REFERENCES MaintenanceRequests(RequestID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bảng StockTransactions
CREATE TABLE IF NOT EXISTS StockTransactions (
    TransactionID INT PRIMARY KEY AUTO_INCREMENT,
    EquipmentID INT NOT NULL,
    EquipmentName VARCHAR(255) DEFAULT NULL,
    TransactionType VARCHAR(50) DEFAULT 'Import',
    Quantity INT DEFAULT 0,
    UnitPrice DECIMAL(12,2) DEFAULT 0.00,
    Supplier VARCHAR(255) DEFAULT NULL,
    EmployeeID INT NOT NULL,
    EmployeeName VARCHAR(150) DEFAULT NULL,
    Reason TEXT DEFAULT NULL,
    TransactionDate DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (EquipmentID) REFERENCES Equipments(EquipmentID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;