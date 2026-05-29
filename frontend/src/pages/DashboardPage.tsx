import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Cog, Wrench, AlertTriangle, CheckCircle, Bell, Clock, Search, Loader2, BoxIcon } from 'lucide-react';
import api from '@/lib/api';
import { formatDate } from '@/lib/helpers';
import { toast } from 'sonner';

interface StatData {
  equipments: number;
  pendingMaintenance: number;
  lowStock: number;
  completed: number;
}

/** Trang Dashboard - tổng quan hệ thống: thống kê, cảnh báo, bảo trì gần đây */
export default function DashboardPage() {
  const [stats, setStats] = useState<StatData>({ equipments: 0, pendingMaintenance: 0, lowStock: 0, completed: 0 });
  const [alerts, setAlerts] = useState<Array<{ type: string; severity: string; message: string }>>([]);
  const [recentMaint, setRecentMaint] = useState<Array<{ status: string; equipmentName: string; description: string; createdAt: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  /** Tải dữ liệu dashboard: số thiết bị, bảo trì chờ, tồn kho thấp, cảnh báo */
  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [eq, maint, st, al] = await Promise.all([
        api.get('/equipment'),
        api.get('/maintenance'),
        api.get('/equipment/storage'),
        api.get('/equipment/alerts'),
      ]);
      setStats({
        equipments: eq.data?.length || 0,
        pendingMaintenance: maint.data?.filter((m: { status: string }) => m.status !== 'Completed').length || 0,
        completed: maint.data?.filter((m: { status: string }) => m.status === 'Completed').length || 0,
        lowStock: st.data?.filter((s: { isLowStock: boolean }) => s.isLowStock).length || 0,
      });
      setAlerts(al.data || []);
      setRecentMaint((maint.data || []).slice(0, 5));
    } catch {
      toast.error('Không thể tải dữ liệu dashboard');
    }
    setLoading(false);
  };

  /** Quét tự động bảo trì - tạo yêu cầu bảo trì cho thiết bị đến hạn */
  const handleScan = async () => {
    setScanning(true);
    try {
      const r = await api.post('/maintenance/scan');
      toast.info(r.data.newRequests > 0 ? `Tạo ${r.data.newRequests} yêu cầu mới` : 'Không có thiết bị nào cần bảo trì');
      loadDashboard();
    } catch {
      toast.error('Lỗi quét bảo trì');
    }
    setScanning(false);
  };

  useEffect(() => { loadDashboard(); }, []);

  const statCards = [
    { label: 'Thiết bị', value: stats.equipments, icon: Cog, gradient: 'from-purple-600/15 to-purple-600/5', iconBg: 'bg-purple-500/15 text-purple-400' },
    { label: 'Cần bảo trì', value: stats.pendingMaintenance, icon: Wrench, gradient: 'from-amber-500/15 to-amber-500/5', iconBg: 'bg-amber-500/15 text-amber-400' },
    { label: 'Tồn kho thấp', value: stats.lowStock, icon: AlertTriangle, gradient: 'from-red-500/15 to-red-500/5', iconBg: 'bg-red-500/15 text-red-400' },
    { label: 'Đã hoàn tất', value: stats.completed, icon: CheckCircle, gradient: 'from-teal-500/15 to-teal-500/5', iconBg: 'bg-teal-500/15 text-teal-400' },
  ];

  const statusMap: Record<string, string> = {
    Pending: 'bg-amber-500/12 text-amber-400',
    Assigned: 'bg-blue-400/12 text-blue-400',
    InProgress: 'bg-purple-400/12 text-purple-300',
    NeedReplacement: 'bg-red-500/12 text-red-400',
    Completed: 'bg-teal-500/12 text-teal-400',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Tổng quan</h1>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map((s) => (
          <Card key={s.label} className={`bg-gradient-to-br ${s.gradient} border-[#2a2e3d] hover:-translate-y-1 transition-all duration-300 cursor-default`}>
            <CardContent className="flex items-center gap-5 p-6">
              <div className={`w-13 h-13 rounded-xl flex items-center justify-center text-xl ${s.iconBg}`}>
                <s.icon className="w-6 h-6" />
              </div>
              <div>
                <span className="text-3xl font-extrabold block">{s.value}</span>
                <span className="text-sm text-gray-400">{s.label}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Dashboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Alerts */}
        <Card className="bg-[#1a1d27] border-[#2a2e3d]">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-400" /> Cảnh báo hệ thống
            </CardTitle>
            <Button size="sm" variant="outline" className="border-[#2a2e3d] text-gray-400 hover:text-white" onClick={handleScan} disabled={scanning}>
              {scanning ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Search className="w-4 h-4 mr-1" />}
              Quét bảo trì
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {alerts.length === 0 ? (
              <p className="text-center text-gray-500 py-8">Không có cảnh báo</p>
            ) : (
              alerts.map((a, i) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-lg hover:bg-[#22263a] transition-colors">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${a.severity === 'Critical' ? 'bg-red-500/12 text-red-400' : a.severity === 'Warning' ? 'bg-amber-500/12 text-amber-400' : 'bg-blue-400/12 text-blue-400'}`}>
                    {a.type === 'LowStock' ? <BoxIcon className="w-4 h-4" /> : a.type === 'MaintenanceDue' ? <Wrench className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                  </div>
                  <div>
                    <p className="text-sm leading-snug">{a.message}</p>
                    <p className="text-[0.7rem] text-gray-500 uppercase tracking-wider mt-0.5">{a.type}</p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent Maintenance */}
        <Card className="bg-[#1a1d27] border-[#2a2e3d]">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="w-4 h-4 text-purple-400" /> Yêu cầu bảo trì gần đây
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentMaint.length === 0 ? (
              <p className="text-center text-gray-500 py-8">Chưa có yêu cầu</p>
            ) : (
              recentMaint.map((m, i) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-lg hover:bg-[#22263a] transition-colors">
                  <Badge variant="outline" className={statusMap[m.status] || ''}>
                    {m.status}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{m.equipmentName}</p>
                    <p className="text-xs text-gray-500 truncate">{m.description}</p>
                  </div>
                  <span className="text-xs text-gray-500 flex-shrink-0">{formatDate(m.createdAt)}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
