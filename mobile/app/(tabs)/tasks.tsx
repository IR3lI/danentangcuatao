import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl, TouchableOpacity, Alert, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { api, getUserName, getUserId } from '../../services/api';
import { maintenanceLogSchema, type MaintenanceLogFormData } from '../../lib/schemas';
import { FormTextArea, FormRadioGroup, GradientButton } from '../../components/FormComponents';

type Task = {
  requestID: number; equipmentName: string; description: string;
  status: string; requestType: string; priority: string;
  assignedToName: string; createdAt: string;
};

/**
 * Màn hình Công việc - Hiển thị danh sách yêu cầu bảo trì chưa hoàn thành.
 * Hỗ trợ: xem trạng thái, ghi nhật ký bảo trì, đánh dấu hoàn tất.
 */
export default function TasksScreen() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [logTaskId, setLogTaskId] = useState<number | null>(null);

  const { control, handleSubmit, formState: { isSubmitting }, reset } = useForm<any>({
    // @ts-ignore
    resolver: zodResolver(maintenanceLogSchema) as any,
    defaultValues: { actionTaken: '', notes: '', employeeID: 1, employeeName: 'Nhân viên' }
  });

  /** Tải danh sách task chưa hoàn thành từ API */
  const load = useCallback(async () => {
    const d = await api<Task[]>('/maintenance');
    if (d) setTasks(d.filter(t => t.status !== 'Completed'));
  }, []);

  /** Tự động tải lại khi tab được focus */
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };
  const fmtDate = (d: string) => d ? new Date(d).toLocaleDateString('vi-VN') : '-';

  /** Trả về style và label tiếng Việt cho từng trạng thái task */
  const getStatusStyle = (s: string) => {
    switch (s) {
      case 'Pending': return { bg: 'rgba(253,203,110,0.12)', color: '#fdcb6e', label: 'Chờ xử lý' };
      case 'Assigned': return { bg: 'rgba(116,185,255,0.12)', color: '#74b9ff', label: 'Đã phân việc' };
      case 'InProgress': return { bg: 'rgba(108,92,231,0.12)', color: '#a29bfe', label: 'Đang xử lý' };
      case 'NeedReplacement': return { bg: 'rgba(255,107,107,0.12)', color: '#ff6b6b', label: 'Cần thay thế' };
      default: return { bg: 'rgba(139,143,163,0.12)', color: '#8b8fa3', label: s };
    }
  };

  /** Xác nhận hoàn tất bảo trì - gọi API PUT /maintenance/{id}/complete */
  const handleComplete = async (id: number) => {
    if (Platform.OS === 'web') {
      if (!window.confirm('Xác nhận hoàn tất bảo trì?')) return;
      const r = await api('/maintenance/' + id + '/complete', 'PUT');
      if (r) { load(); }
    } else {
      Alert.alert('Xác nhận', 'Xác nhận hoàn tất bảo trì?', [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Hoàn tất', onPress: async () => {
          const r = await api('/maintenance/' + id + '/complete', 'PUT');
          if (r) { load(); }
        }},
      ]);
    }
  };

  /** Gửi form ghi nhật ký bảo trì - gọi API POST /maintenance/{id}/log */
  const handleLog = async (data: any) => {
    if (!logTaskId) return;
    const name = await getUserName();
    const empId = await getUserId();
    const r = await api('/maintenance/' + logTaskId + '/log', 'POST', {
      employeeID: empId, employeeName: name,
      actionTaken: data.actionTaken, notes: data.notes,
    });
    if (r) { reset({ actionTaken: '', notes: '' }); setLogTaskId(null); load(); }
  };

  if (logTaskId) {
    return (
      <ScrollView style={s.container}>
        <View style={s.card}>
          <TouchableOpacity style={s.backBtn} onPress={() => setLogTaskId(null)}>
            <Ionicons name="arrow-back" size={20} color="#a29bfe" />
            <Text style={s.backText}>Quay lại</Text>
          </TouchableOpacity>
          <Text style={s.cardTitle}>Ghi nhật ký bảo trì #{logTaskId}</Text>
          
          <FormRadioGroup
            control={control}
            name="actionTaken"
            label="Hành động"
            options={[
              { value: 'Inspected', label: 'Kiểm tra', icon: '🔍' },
              { value: 'Repaired', label: 'Sửa chữa', icon: '🔧' },
              { value: 'Replaced', label: 'Thay thế', icon: '🔄' },
              { value: 'UsedSpare', label: 'Dùng dự phòng', icon: '📦' }
            ]}
          />
          
          <FormTextArea
            control={control}
            name="notes"
            label="Ghi chú"
            placeholder="Mô tả chi tiết công việc đã làm..."
          />
          
          <GradientButton
            onPress={handleSubmit(handleLog)}
            label="Lưu nhật ký"
            loading={isSubmitting}
            icon="save-outline"
          />
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={s.container} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#a29bfe" />}>
      {tasks.length === 0 ? (
        <View style={s.empty}>
          <Ionicons name="checkmark-circle-outline" size={56} color="#00cec9" />
          <Text style={s.emptyTitle}>Không có công việc!</Text>
          <Text style={s.emptyText}>Bạn đã hoàn thành tất cả 🎉</Text>
        </View>
      ) : (
        tasks.map((t) => {
          const st = getStatusStyle(t.status);
          return (
            <View key={t.requestID} style={s.taskCard}>
              <View style={s.taskHeader}>
                <View style={[s.taskIcon, { backgroundColor: t.requestType === 'Emergency' ? 'rgba(255,107,107,0.12)' : 'rgba(253,203,110,0.12)' }]}>
                  <Ionicons name={t.requestType === 'Emergency' ? 'flash' : 'construct'} size={20} color={t.requestType === 'Emergency' ? '#ff6b6b' : '#fdcb6e'} />
                </View>
                <View style={s.taskInfo}>
                  <Text style={s.taskTitle}>{t.equipmentName}</Text>
                  <Text style={s.taskDesc} numberOfLines={2}>{t.description}</Text>
                </View>
              </View>
              <View style={s.taskMeta}>
                <View style={[s.badge, { backgroundColor: st.bg }]}>
                  <Text style={[s.badgeText, { color: st.color }]}>{st.label}</Text>
                </View>
                <Text style={s.taskDate}>{fmtDate(t.createdAt)}</Text>
              </View>
              {(t.status === 'Assigned' || t.status === 'InProgress' || t.status === 'NeedReplacement') && (
                <View style={s.taskActions}>
                  <TouchableOpacity style={s.actionBtn} onPress={() => {
                    reset({ actionTaken: '', notes: '' });
                    setLogTaskId(t.requestID);
                  }}>
                    <Ionicons name="clipboard-outline" size={16} color="#a29bfe" />
                    <Text style={s.actionText}>Ghi nhật ký</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[s.actionBtn, s.actionBtnSuccess]} onPress={() => handleComplete(t.requestID)}>
                    <Ionicons name="checkmark-circle-outline" size={16} color="#00cec9" />
                    <Text style={[s.actionText, { color: '#00cec9' }]}>Hoàn tất</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })
      )}
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f1117', padding: 16 },
  empty: { alignItems: 'center', paddingTop: 80 },
  emptyTitle: { color: '#e4e6f0', fontSize: 18, fontWeight: '700', marginTop: 16 },
  emptyText: { color: '#8b8fa3', fontSize: 14, marginTop: 4 },
  taskCard: { backgroundColor: '#1a1d27', borderRadius: 16, borderWidth: 1, borderColor: '#2a2e3d', padding: 16, marginBottom: 12 },
  taskHeader: { flexDirection: 'row', gap: 12 },
  taskIcon: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  taskInfo: { flex: 1 },
  taskTitle: { fontSize: 16, fontWeight: '700', color: '#e4e6f0', marginBottom: 4 },
  taskDesc: { fontSize: 13, color: '#8b8fa3', lineHeight: 18 },
  taskMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  taskDate: { fontSize: 12, color: '#8b8fa3' },
  taskActions: { flexDirection: 'row', gap: 8, marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#2a2e3d' },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, backgroundColor: 'rgba(108,92,231,0.1)', borderWidth: 1, borderColor: 'rgba(108,92,231,0.2)' },
  actionBtnSuccess: { backgroundColor: 'rgba(0,206,201,0.1)', borderColor: 'rgba(0,206,201,0.2)' },
  actionText: { fontSize: 13, fontWeight: '600', color: '#a29bfe' },
  // Log form
  card: { backgroundColor: '#1a1d27', borderRadius: 16, borderWidth: 1, borderColor: '#2a2e3d', padding: 20 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16 },
  backText: { color: '#a29bfe', fontSize: 14, fontWeight: '600' },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#e4e6f0', marginBottom: 20 },
});
