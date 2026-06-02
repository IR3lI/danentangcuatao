/**
 * AuthContext - Quản lý trạng thái xác thực toàn ứng dụng.
 * Cung cấp: isLoggedIn, userName, loading, login(), logout().
 * Kiểm tra token hợp lệ khi khởi động app bằng API /auth/me.
 */
import React, { createContext, useContext, useState, useEffect } from 'react';
import { login as apiLogin, logout as apiLogout, getStoredToken, getUserName, api } from '../services/api';

type AuthCtx = {
  isLoggedIn: boolean;
  userName: string;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthCtx>({} as AuthCtx);

/**
 * Provider bao bọc toàn bộ app, cung cấp context xác thực cho các component con.
 * Khi khởi động: kiểm tra token đã lưu → gọi API /auth/me để validate.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userName, setUserName] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const t = await getStoredToken();
      if (t) {
        // Gọi API để kiểm tra token còn hợp lệ không
        const profile = await api<{ id: number; fullName: string }>('/auth/me');
        if (profile && profile.id) {
          const name = await getUserName();
          setUserName(name || profile.fullName);
          setIsLoggedIn(true);
        } else {
          // Token hết hạn hoặc không hợp lệ → xóa và về login
          await apiLogout();
        }
      }
      setLoading(false);
    })();
  }, []);

  /** Đăng nhập - gọi API và cập nhật state nếu thành công */
  const login = async (email: string, password: string) => {
    const result = await apiLogin(email, password);
    if (result.success) {
      setIsLoggedIn(true);
      setUserName(result.fullName || '');
    }
    return result;
  };

  /** Đăng xuất - xóa token và reset state */
  const logout = async () => {
    await apiLogout();
    setIsLoggedIn(false);
    setUserName('');
  };

  return (
    <AuthContext.Provider value={{ isLoggedIn, userName, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

/** Hook lấy context xác thực - dùng trong các component con */
export const useAuth = () => useContext(AuthContext);
