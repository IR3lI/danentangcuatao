# BÁO CÁO THUYẾT MINH THIẾT KẾ KIẾN TRÚC & GIẢI PHÁP TỔNG THỂ
## ĐỒ ÁN: PHÁT TRIỂN ỨNG DỤNG ĐA NỀN TẢNG
### HỆ: KỸ SƯ | NGÀNH: KHOA HỌC MÁY TÍNH

---

## 1. Kiến Trúc Giải Pháp Tổng Thể

Hệ thống được thiết kế theo kiến trúc phân tầng hiện đại, phân tách rõ ràng trách nhiệm giữa Frontend (giao diện quản lý & ứng dụng nhân viên), Backend (API điều hướng nghiệp vụ), và Cơ sở dữ liệu lưu trữ.

### Sơ Đồ Kiến Trúc Hệ Thống (Architecture Diagram)

```mermaid
graph TD
    %% Clients
    subgraph Clients ["Tầng Giao Diện (Client Layer)"]
        WEB["CineManager (Web App - React/Vite)"]
        MOBILE["CineStaff (Mobile App - React Native/Expo)"]
        BOOKING["Booking Portal (User Web - HTML/CSS/JS)"]
    end

    %% API Gateway / Backend
    subgraph Backend ["Tầng Xử Lý Nghiệp Vụ (Backend Service Layer)"]
        API["ASP.NET Core Web API"]
        JWT["Bộ Xác Thực & Cấp Token (JWT/Refresh Token)"]
        CTRLS["Bộ Điều Hướng Nghiệp Vụ (Controllers)"]
        
        API --> JWT
        API --> CTRLS
    end

    %% Database
    subgraph Storage ["Tầng Lưu Trữ (Data Layer)"]
        DB[".NET File-Based JSON DB"]
        USERS_JSON["data/users.json"]
        ROOMS_JSON["data/rooms.json"]
        SHOWTIMES_JSON["data/showtimes.json"]
        EQUIP_JSON["data/equipments.json"]
        MAINT_JSON["data/maintenance_requests.json"]
        INCIDENT_JSON["data/incidents.json"]
        
        DB --> USERS_JSON
        DB --> ROOMS_JSON
        DB --> SHOWTIMES_JSON
        DB --> EQUIP_JSON
        DB --> MAINT_JSON
        DB --> INCIDENT_JSON
    end

    %% Connections
    WEB -- "REST APIs (JSON) / JWT Auth" --> API
    MOBILE -- "REST APIs (JSON) / JWT Auth" --> API
    BOOKING -- "REST APIs (JSON)" --> API

    CTRLS -- "JsonFileService (I/O)" --> DB
```

---

## 2. Thiết Kế Cơ Sở Dữ Liệu & Dòng Chảy Dữ Liệu (Data Flow)

Để đáp ứng đầy đủ các tiêu chuẩn nghiệp vụ tự động hóa, hệ thống triển khai cơ chế **ràng buộc liên hoàn giữa Sự cố $\rightarrow$ Trạng thái phòng $\rightarrow$ Xếp lịch suất chiếu**.

### Sơ Đồ Luồng Xử Lý Sự Cố & Bảo Trì Phòng Chiếu (Data Flow Diagram)

```mermaid
sequenceDiagram
    autonumber
    actor NV as Nhân Viên Rạp
    actor QL as Quản Lý
    actor KT as Kỹ Thuật Viên
    participant HT as Hệ Thống Backend API
    participant DB as CSDL (JSON DB)

    Note over NV, DB: 1. LUỒNG BÁO SỰ CỐ & KHÓA PHÒNG CHIẾU TỰ ĐỘNG
    NV->>HT: POST /api/incident (Báo hỏng Loa/Máy chiếu tại Phòng A)
    activate HT
    HT->>DB: Ghi nhận sự cố trạng thái 'Open'
    HT->>DB: Cập nhật Phòng A: RoomStatus = 'Maintenance'
    HT-->>NV: 200 OK (Đã tiếp nhận sự cố & khóa phòng)
    deactivate HT

    Note over QL, DB: 2. LUỒNG XẾP LỊCH CHIẾU - CHẶN PHÒNG HỎNG
    QL->>HT: POST /api/showtime (Tạo suất chiếu mới tại Phòng A)
    activate HT
    HT->>DB: Đọc trạng thái Phòng A
    alt Phòng A có RoomStatus == 'Maintenance'
        HT-->>QL: 400 Bad Request (Lỗi: Phòng đang bảo trì!)
    else Phòng A có RoomStatus == 'Active'
        HT->>DB: Kiểm tra trùng giờ chiếu
        HT->>DB: Lưu suất chiếu mới
        HT-->>QL: 200 OK (Thành công)
    end
    deactivate HT

    Note over KT, DB: 3. LUỒNG BẢO TRÌ & MỞ KHÓA PHÒNG TỰ ĐỘNG
    KT->>HT: PUT /api/maintenance/{id}/complete (Hoàn tất bảo trì)
    activate HT
    HT->>DB: Đổi trạng thái yêu cầu bảo trì thành 'Completed'
    HT->>DB: Đổi trạng thái Sự cố liên kết thành 'Resolved'
    HT->>DB: Kiểm tra xem Phòng A còn sự cố/bảo trì nào khác không
    alt Phòng A sạch sự cố
        HT->>DB: Khôi phục Phòng A: RoomStatus = 'Active'
    end
    HT-->>KT: 200 OK (Bảo trì xong & mở khóa phòng thành công)
    deactivate HT
```

---

## 3. Lựa Chọn Công Nghệ & Khả Năng Mở Rộng, Bảo Trì

Hệ thống được chọn lọc các công nghệ hàng đầu nhằm đáp ứng tiêu chuẩn đồ án tốt nghiệp và có thể đưa vào vận hành thực tế:

1.  **Backend (ASP.NET Core Web API 8.0):**
    *   **Hiệu năng cao:** Đứng đầu trong các framework backend về tốc độ xử lý request và khả năng chịu tải.
    *   **Tính mở rộng (Scalability):** Thiết kế theo mô hình kiến trúc điều hướng (Controller-Service pattern). Nếu hệ thống mở rộng, ta chỉ cần thay thế `JsonFileService` bằng lớp truy cập dữ liệu thực tế `EF Core` nối vào SQL Server hoặc PostgreSQL mà không ảnh hưởng tới logic nghiệp vụ ở Controller.
    *   **Bảo mật:** Sử dụng giải pháp mã hóa mật khẩu **BCrypt** độ an toàn cao, cơ chế cấp và xoay vòng khóa **JWT & Refresh Token Rotation** chống tấn công đánh cắp phiên đăng nhập.
2.  **Web App CineManager (React + Vite + TypeScript):**
    *   Sử dụng cơ chế render client-side cực nhanh, thư viện UI hiện đại thiết kế tối giản, trực quan, hỗ trợ Manager tổng hợp dữ liệu thời gian thực.
3.  **Mobile App CineStaff (React Native + Expo):**
    *   Cho phép biên dịch mã nguồn đa nền tảng (chạy mượt mà trên cả Android và iOS) chỉ từ một bộ code React duy nhất.
    *   Sử dụng SecureStore mã hóa thông tin token đăng nhập của nhân viên an toàn ngay trên phần cứng điện thoại.
4.  **Cấu trúc dữ liệu JSON DB gọn nhẹ:**
    *   Tối ưu hóa khả năng đóng gói, giúp đồ án dễ dàng mang đi demo, cài đặt chạy thử mà không phụ thuộc vào hệ quản trị cơ sở dữ liệu cồng kềnh, dễ lỗi kết nối.
