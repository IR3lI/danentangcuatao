import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, Search, Edit, Trash2, Loader2 } from 'lucide-react';
import { StyledSelect } from '@/components/ui/styled-select';
import api from '@/lib/api';
import { categoryLabels, categoryOptions } from '@/lib/helpers';
import { equipmentSchema, type EquipmentFormData } from '@/lib/schemas';
import { toast } from 'sonner';

interface Equipment {
  equipmentID: number;
  equipmentName: string;
  category: string;
  technicalSpecs: string;
  manufacturer: string;
  unit: string;
}

/** Trang quản lý Thiết bị - CRUD thiết bị rạp (máy chiếu, loa, ghế...) */
export default function EquipmentPage() {
  const [list, setList] = useState<Equipment[]>([]);
  const [filtered, setFiltered] = useState<Equipment[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);

  const { register, handleSubmit, reset, setValue, watch, formState: { errors, isSubmitting } } = useForm<EquipmentFormData>({
    resolver: zodResolver(equipmentSchema),
  });

  const watchCategory = watch('category');

  /** Tải danh sách thiết bị từ API */
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/equipment');
      setList(r.data || []);
    } catch { toast.error('Lỗi tải thiết bị'); }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  /** Lọc danh sách thiết bị theo từ khóa tìm kiếm (tên hoặc phân loại) */
  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(list.filter((e) => e.equipmentName.toLowerCase().includes(q) || e.category.toLowerCase().includes(q)));
  }, [search, list]);

  /** Mở dialog thêm thiết bị mới - reset form về giá trị mặc định */
  const openAdd = () => {
    setEditId(null);
    reset({ equipmentName: '', category: 'MayChieu', technicalSpecs: '', manufacturer: '', unit: 'Cái' });
    setDialogOpen(true);
  };

  /** Mở dialog sửa thiết bị - điền sẵn dữ liệu hiện tại vào form */
  const openEdit = (eq: Equipment) => {
    setEditId(eq.equipmentID);
    reset({ equipmentName: eq.equipmentName, category: eq.category, technicalSpecs: eq.technicalSpecs, manufacturer: eq.manufacturer, unit: eq.unit });
    setDialogOpen(true);
  };

  /** Gửi form thêm/sửa thiết bị - gọi API POST hoặc PUT tùy editId */
  const onSubmit = async (data: EquipmentFormData) => {
    try {
      if (editId) {
        await api.put(`/equipment/${editId}`, data);
        toast.success('Đã cập nhật thiết bị');
      } else {
        await api.post('/equipment', data);
        toast.success('Đã thêm thiết bị');
      }
      setDialogOpen(false);
      load();
    } catch { toast.error('Thao tác thất bại'); }
  };

  /** Xóa thiết bị - xác nhận trước khi gọi API DELETE */
  const handleDelete = async (id: number) => {
    if (!confirm('Xóa thiết bị này?')) return;
    try {
      await api.delete(`/equipment/${id}`);
      toast.success('Đã xóa');
      load();
    } catch { toast.error('Xóa thất bại'); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">Thiết bị</h1>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <Input
              placeholder="Tìm kiếm thiết bị..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 w-64 bg-[#1a1d27] border-[#2a2e3d] text-white"
            />
          </div>
          <Button onClick={openAdd} className="bg-gradient-to-r from-purple-600 to-purple-400 hover:shadow-lg hover:shadow-purple-600/30">
            <Plus className="w-4 h-4 mr-1" /> Thêm thiết bị
          </Button>
        </div>
      </div>

      <Card className="bg-[#1a1d27] border-[#2a2e3d]">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-purple-400" /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-[#2a2e3d] hover:bg-transparent">
                  <TableHead className="text-gray-400">ID</TableHead>
                  <TableHead className="text-gray-400">Tên thiết bị</TableHead>
                  <TableHead className="text-gray-400">Phân loại</TableHead>
                  <TableHead className="text-gray-400">Thông số</TableHead>
                  <TableHead className="text-gray-400">Nhà SX</TableHead>
                  <TableHead className="text-gray-400">Đơn vị</TableHead>
                  <TableHead className="text-gray-400">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center text-gray-500 py-12">Chưa có thiết bị</TableCell></TableRow>
                ) : (
                  filtered.map((e) => (
                    <TableRow key={e.equipmentID} className="border-[#2a2e3d]/50 hover:bg-[#22263a] transition-colors">
                      <TableCell>{e.equipmentID}</TableCell>
                      <TableCell className="font-semibold">{e.equipmentName}</TableCell>
                      <TableCell>{categoryLabels[e.category] || e.category}</TableCell>
                      <TableCell className="text-sm max-w-[200px] truncate">{e.technicalSpecs}</TableCell>
                      <TableCell>{e.manufacturer}</TableCell>
                      <TableCell>{e.unit}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="outline" size="icon" className="h-7 w-7 border-[#2a2e3d]" onClick={() => openEdit(e)}>
                            <Edit className="w-3 h-3" />
                          </Button>
                          <Button variant="outline" size="icon" className="h-7 w-7 border-[#2a2e3d] text-red-400 hover:text-red-300" onClick={() => handleDelete(e.equipmentID)}>
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialog Add/Edit */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-[#1a1d27] border-[#2a2e3d] text-white sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editId ? 'Sửa thiết bị' : 'Thêm thiết bị'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-2 gap-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-gray-400">Tên thiết bị</Label>
              <Input className="bg-[#0f1117] border-[#2a2e3d]" {...register('equipmentName')} />
              {errors.equipmentName && <p className="text-xs text-red-400">{errors.equipmentName.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label className="text-gray-400">Phân loại</Label>
              <StyledSelect
                value={watchCategory || 'MayChieu'}
                onValueChange={(v) => setValue('category', v)}
                options={categoryOptions}
                placeholder="Chọn phân loại"
              />
              {errors.category && <p className="text-xs text-red-400">{errors.category.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label className="text-gray-400">Thông số kỹ thuật</Label>
              <Input className="bg-[#0f1117] border-[#2a2e3d]" {...register('technicalSpecs')} />
              {errors.technicalSpecs && <p className="text-xs text-red-400">{errors.technicalSpecs.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label className="text-gray-400">Nhà sản xuất</Label>
              <Input className="bg-[#0f1117] border-[#2a2e3d]" {...register('manufacturer')} />
              {errors.manufacturer && <p className="text-xs text-red-400">{errors.manufacturer.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label className="text-gray-400">Đơn vị</Label>
              <Input className="bg-[#0f1117] border-[#2a2e3d]" {...register('unit')} />
              {errors.unit && <p className="text-xs text-red-400">{errors.unit.message}</p>}
            </div>
            <div className="col-span-2 flex justify-end pt-2">
              <Button type="submit" disabled={isSubmitting} className="bg-gradient-to-r from-purple-600 to-purple-400">
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
                {editId ? 'Cập nhật' : 'Lưu'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
