import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Film, Mail, Lock, ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { loginSchema, type LoginFormData } from '@/lib/schemas';
import { useAuth } from '@/contexts/AuthContext';
import { useState } from 'react';

/** Trang Đăng nhập - Xử lý đăng nhập của nhân viên/admin */
export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const { register, handleSubmit, formState: { errors } } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  /** Xử lý submit form đăng nhập - gọi hàm login từ AuthContext */
  const onSubmit = async (data: LoginFormData) => {
    setLoading(true);
    setErrorMsg('');
    const result = await login(data.email, data.password);
    setLoading(false);
    if (result.success) {
      navigate('/');
    } else {
      setErrorMsg(result.message || 'Đăng nhập thất bại');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-gradient-to-br from-[#0f1117] via-[#1a1040] to-[#0f1117]">
      {/* Animated background blobs */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-12 -left-20 w-72 h-72 bg-purple-600/30 rounded-full blur-[80px] animate-pulse" />
        <div className="absolute -bottom-16 -right-16 w-64 h-64 bg-teal-500/30 rounded-full blur-[80px] animate-pulse [animation-delay:3s]" />
        <div className="absolute top-[40%] left-[60%] w-52 h-52 bg-amber-400/20 rounded-full blur-[80px] animate-pulse [animation-delay:6s]" />
        <div className="absolute top-[60%] left-[10%] w-44 h-44 bg-rose-500/20 rounded-full blur-[80px] animate-pulse [animation-delay:9s]" />
      </div>

      <div className="relative z-10 w-[420px] max-w-[92vw] bg-[#1a1d27]/85 backdrop-blur-xl border border-[#2a2e3d] rounded-2xl p-10 shadow-2xl animate-in fade-in slide-in-from-bottom-6 duration-600">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-purple-600 to-purple-400 inline-flex items-center justify-center text-white text-3xl mb-4 shadow-lg shadow-purple-600/40">
            <Film className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold bg-gradient-to-r from-purple-400 to-teal-400 bg-clip-text text-transparent">
            CineManager
          </h1>
          <p className="text-sm text-gray-400 mt-1">Quản lý Bảo trì & Kho Thiết bị</p>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-gray-400 flex items-center gap-2 text-sm">
              <Mail className="w-4 h-4" /> Email
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="admin@cinema.vn"
              className="bg-[#0f1117] border-[#2a2e3d] text-white placeholder:text-gray-600 focus:border-purple-500 focus:ring-purple-500/20 h-11"
              {...register('email')}
            />
            {errors.email && <p className="text-xs text-red-400">{errors.email.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-gray-400 flex items-center gap-2 text-sm">
              <Lock className="w-4 h-4" /> Mật khẩu
            </Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              className="bg-[#0f1117] border-[#2a2e3d] text-white placeholder:text-gray-600 focus:border-purple-500 focus:ring-purple-500/20 h-11"
              {...register('password')}
            />
            {errors.password && <p className="text-xs text-red-400">{errors.password.message}</p>}
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full h-12 bg-gradient-to-r from-purple-600 to-purple-400 hover:from-purple-500 hover:to-purple-300 text-white font-semibold text-base transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-purple-600/40"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <span>Đăng nhập</span>
                <ArrowRight className="w-5 h-5 ml-2" />
              </>
            )}
          </Button>

          {errorMsg && (
            <div className="mt-3 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm text-center">
              {errorMsg}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
