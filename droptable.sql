-- 1. Xóa các bảng phụ thuộc nhiều nhất (Chi tiết, Tồn kho, Lô)
DROP TABLE IF EXISTS InventoryStock;
DROP TABLE IF EXISTS BatchLot;
DROP TABLE IF EXISTS VoucherDetail;

-- 2. Xóa bảng Phiếu và Tài khoản (Phụ thuộc vào NV, NCC)
DROP TABLE IF EXISTS InventoryVoucher;
DROP TABLE IF EXISTS UserAccount;

-- 3. Xóa bảng Nguyên vật liệu (Phụ thuộc vào Danh mục)
DROP TABLE IF EXISTS RawMaterial;

-- 4. Xóa các bảng danh mục gốc (Không phụ thuộc ai)
DROP TABLE IF EXISTS Category;
DROP TABLE IF EXISTS Warehouse;
DROP TABLE IF EXISTS Supplier;
DROP TABLE IF EXISTS Employee;