import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import api from '@/lib/api';

interface AuthContextType {
  token: string | null;
  userName: string;
  login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

/**
 * AuthProvider - Provider quản lý state đăng nhập (token, userName) cho web.
 * Cung cấp các hàm login/logout và lưu token vào localStorage để giữ phiên.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [userName, setUserName] = useState('Admin');

  useEffect(() => {
    if (token) {
      localStorage.setItem('token', token);
    } else {
      localStorage.removeItem('token');
    }
  }, [token]);

  /** Gọi API đăng nhập, lưu token và tên hiển thị nếu thành công */
  const login = async (email: string, password: string) => {
    try {
      const res = await api.post('/auth/login', { email, password });
      const data = res.data;
      if (data.status === 'success') {
        setToken(data.data.token);
        setUserName(data.data.fullName || 'Admin');
        return { success: true };
      }
      return { success: false, message: data.message || 'Đăng nhập thất bại' };
    } catch {
      return { success: false, message: 'Lỗi kết nối server' };
    }
  };

  /** Xóa token và đăng xuất */
  const logout = () => {
    setToken(null);
    setUserName('Admin');
  };

  return (
    <AuthContext.Provider value={{ token, userName, login, logout, isAuthenticated: !!token }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
