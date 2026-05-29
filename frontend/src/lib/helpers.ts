/** Format ngày tháng sang định dạng DD/MM/YYYY */
export function formatDate(d: string | null | undefined): string {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('vi-VN');
}

/** Format ngày tháng giờ phút sang định dạng DD/MM/YYYY HH:mm */
export function formatDateTime(d: string | null | undefined): string {
  if (!d) return '-';
  return new Date(d).toLocaleString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

/** Format số tiền (thêm dấu phẩy và chữ đ) */
export function formatMoney(n: number): string {
  return new Intl.NumberFormat('vi-VN').format(n) + 'đ';
}

export const categoryLabels: Record<string, string> = {
  MayChieu: 'Máy chiếu',
  Loa: 'Loa',
  GheNgoi: 'Ghế ngồi',
  LinhKienDienTu: 'Linh kiện ĐT',
  MayBong: 'Máy bỏng',
  MayLamNuoc: 'Máy nước',
};

export const categoryOptions = [
  { value: 'MayChieu', label: 'Máy chiếu' },
  { value: 'Loa', label: 'Loa' },
  { value: 'GheNgoi', label: 'Ghế ngồi' },
  { value: 'LinhKienDienTu', label: 'Linh kiện ĐT' },
  { value: 'MayBong', label: 'Máy bỏng' },
  { value: 'MayLamNuoc', label: 'Máy nước' },
];

export const maintenanceStatusLabels: Record<string, string> = {
  Pending: 'Chờ xử lý',
  Assigned: 'Đã phân việc',
  InProgress: 'Đang xử lý',
  NeedReplacement: 'Cần thay thế',
  Completed: 'Hoàn tất',
};

export const movieStatusLabels: Record<string, string> = {
  NowShowing: 'Đang chiếu',
  ComingSoon: 'Sắp chiếu',
  Ended: 'Đã kết thúc',
};

export const roomStatusLabels: Record<string, string> = {
  Active: 'Hoạt động',
  Maintenance: 'Bảo trì',
  Inactive: 'Ngừng',
};
