/**
 * Service API - Quản lý kết nối giữa mobile app và backend server.
 * Bao gồm: quản lý token, gọi API tự động refresh, đăng nhập/đăng xuất.
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Đổi thành IP máy tính nếu test trên thiết bị thật
// Web → dùng localhost, Android emulator → 10.0.2.2, thiết bị thật → IP máy
const LOCAL_IP = '192.168.2.2'; // ← Thay đổi IP này khi test trên thiết bị thật

const BASE_URL = Platform.select({
  web: 'http://localhost:5050/api',
  android: `http://${LOCAL_IP}:5050/api`, // Android thiết bị thật dùng IP máy
  default: `http://${LOCAL_IP}:5050/api`, // iOS / thiết bị thật
})!;

// Secure Store keys
const ACCESS_TOKEN_KEY = 'access_token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const USER_NAME_KEY = 'user_name';
const USER_ID_KEY = 'user_id';

let token: string | null = null;

/**
 * Lưu giá trị vào storage.
 * Trên mobile dùng SecureStore (mã hóa), trên web dùng localStorage.
 */
async function secureSet(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      localStorage.setItem(key, value);
    } else {
      await SecureStore.setItemAsync(key, value);
    }
  } catch (e) {
    console.error('Storage set error:', e);
  }
}

/**
 * Đọc giá trị từ storage (SecureStore trên mobile, localStorage trên web).
 */
async function secureGet(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return localStorage.getItem(key);
    } else {
      return await SecureStore.getItemAsync(key);
    }
  } catch (e) {
    console.error('Storage get error:', e);
    return null;
  }
}

/**
 * Xóa giá trị khỏi storage.
 */
async function secureDelete(key: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      localStorage.removeItem(key);
    } else {
      await SecureStore.deleteItemAsync(key);
    }
  } catch (e) {
    console.error('Storage delete error:', e);
  }
}

/**
 * Lưu cặp access token và refresh token vào storage.
 * Nếu truyền null thì xóa token khỏi storage.
 */
export async function setTokens(accessToken: string | null, refreshToken?: string | null) {
  token = accessToken;
  if (accessToken) {
    await secureSet(ACCESS_TOKEN_KEY, accessToken);
  } else {
    await secureDelete(ACCESS_TOKEN_KEY);
  }
  if (refreshToken !== undefined) {
    if (refreshToken) {
      await secureSet(REFRESH_TOKEN_KEY, refreshToken);
    } else {
      await secureDelete(REFRESH_TOKEN_KEY);
    }
  }
}

/**
 * Lấy access token đã lưu từ storage.
 */
export async function getStoredToken(): Promise<string | null> {
  const t = await secureGet(ACCESS_TOKEN_KEY);
  token = t;
  return t;
}

/**
 * Lấy refresh token đã lưu từ storage.
 */
async function getStoredRefreshToken(): Promise<string | null> {
  return await secureGet(REFRESH_TOKEN_KEY);
}

/**
 * Làm mới access token bằng refresh token.
 * Áp dụng cơ chế debounce: nếu đang refresh thì trả về promise đang chạy.
 * Gọi API POST /auth/refresh để lấy cặp token mới.
 */
let isRefreshing = false;
let refreshPromise: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  // Tránh gọi refresh song song nhiều lần
  if (isRefreshing && refreshPromise) {
    return refreshPromise;
  }

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      const refreshToken = await getStoredRefreshToken();
      if (!refreshToken) return false;

      const res = await fetch(BASE_URL + '/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      if (!res.ok) return false;

      const data = await res.json();
      if (data.status === 'success') {
        await setTokens(data.data.token, data.data.refreshToken);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Hàm gọi API chung - tự động gắn Bearer token.
 * Nếu server trả 401 (token hết hạn) → tự động refresh token và thử lại.
 * @param path - Đường dẫn API (ví dụ: '/equipment')
 * @param method - HTTP method (GET, POST, PUT, DELETE)
 * @param body - Dữ liệu gửi kèm (cho POST/PUT)
 * @returns Dữ liệu trả về từ server hoặc null nếu lỗi
 */
export async function api<T = any>(path: string, method = 'GET', body?: any): Promise<T | null> {
  try {
    const opts: RequestInit = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    };
    if (body) opts.body = JSON.stringify(body);
    let res = await fetch(BASE_URL + path, opts);

    // Nếu 401, thử refresh token rồi gọi lại
    if (res.status === 401) {
      const refreshed = await refreshTokens();
      if (refreshed) {
        opts.headers = {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        };
        res = await fetch(BASE_URL + path, opts);
        if (res.status === 401) return null;
      } else {
        return null;
      }
    }

    return await res.json();
  } catch (e: any) {
    console.error('API Error:', e.message);
    return null;
  }
}

/**
 * Đăng nhập với email và mật khẩu.
 * Gọi API POST /auth/login, lưu token và tên user vào storage.
 * @returns Object chứa success, message (nếu lỗi), fullName (nếu thành công)
 */
export async function login(email: string, password: string): Promise<{ success: boolean; message?: string; fullName?: string }> {
  try {
    const res = await fetch(BASE_URL + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (data.status === 'success') {
      await setTokens(data.data.token, data.data.refreshToken);
      await secureSet(USER_NAME_KEY, data.data.fullName || '');
      // Decode JWT to extract user ID
      try {
        const payload = JSON.parse(atob(data.data.token.split('.')[1]));
        const userId = payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'] || '0';
        await secureSet(USER_ID_KEY, String(userId));
      } catch { await secureSet(USER_ID_KEY, '0'); }
      return { success: true, fullName: data.data.fullName };
    }
    return { success: false, message: data.message || 'Đăng nhập thất bại' };
  } catch (e: any) {
    return { success: false, message: 'Không kết nối được server' };
  }
}

/**
 * Đăng xuất - thu hồi refresh token phía server và xóa token khỏi storage.
 */
export async function logout() {
  // Thu hồi refresh token phía server
  try {
    const refreshToken = await getStoredRefreshToken();
    if (refreshToken) {
      await fetch(BASE_URL + '/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
    }
  } catch {}

  // Xóa token khỏi Storage
  await setTokens(null, null);
  await secureDelete(USER_NAME_KEY);
  await secureDelete(USER_ID_KEY);
}

/**
 * Lấy tên người dùng đã lưu từ storage.
 * Trả về 'Nhân viên' nếu chưa có.
 */
export async function getUserName(): Promise<string> {
  return (await secureGet(USER_NAME_KEY)) || 'Nhân viên';
}

/**
 * Lấy ID người dùng đã lưu từ storage.
 * Trả về 0 nếu chưa có.
 */
export async function getUserId(): Promise<number> {
  const id = await secureGet(USER_ID_KEY);
  return id ? parseInt(id, 10) : 0;
}
