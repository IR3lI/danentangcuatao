import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl, Alert, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { api, getUserName, getUserId } from '../../services/api';
import { incidentSchema, type IncidentFormData } from '../../lib/schemas';
import { FormPicker, FormTextArea, GradientButton } from '../../components/FormComponents';

type Room = { roomID: number; roomName: string };
type Incident = { incidentID: number; roomName: string; employeeName: string; description: string; status: string; reportedAt: string };

/**
 * Màn hình Báo cáo sự cố - Gửi báo cáo sự cố phòng chiếu.
 * Hiển thị form chọn phòng + mô tả, và danh sách sự cố đã báo cáo.
 */
export default function ReportScreen() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const { control, handleSubmit, formState: { isSubmitting }, reset } = useForm<any>({
    // @ts-ignore
    resolver: zodResolver(incidentSchema) as any,
    defaultValues: { roomID: undefined, description: '' }
  });

  /** Tải danh sách phòng và sự cố từ API */
  const load = useCallback(async () => {
    const [r, i] = await Promise.all([api<Room[]>('/room'), api<Incident[]>('/incident')]);
    if (r) { 
      setRooms(r);
    }
    if (i) setIncidents(i);
  }, []);

  /** Tự động tải lại khi tab được focus */
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };
  const fmtDate = (d: string) => d ? new Date(d).toLocaleDateString('vi-VN') : '-';

  /** Gửi báo cáo sự cố - gọi API POST /incident và hiển thông báo */
  const onSubmit = async (data: any) => {
    const name = await getUserName();
    const empId = await getUserId();
    const room = rooms.find(r => r.roomID === data.roomID);
    
    const r = await api('/incident', 'POST', {
      roomID: data.roomID, roomName: room?.roomName || '',
      description: data.description, employeeID: empId, employeeName: name,
    });
    
    if (r) {
      reset({ roomID: undefined, description: '' });
      if (Platform.OS === 'web') { window.alert('Đã gửi báo cáo sự cố!'); }
      else { Alert.alert('✅ Thành công', 'Đã gửi báo cáo sự cố!'); }
      load();
    }
  };

  /** Trả về icon và màu sắc cho từng trạng thái sự cố */
  const getStatusInfo = (s: string) => {
    switch (s) {
      case 'Open': return { icon: 'alert-circle' as const, color: '#fdcb6e', label: 'Mở' };
      case 'InProgress': return { icon: 'reload' as const, color: '#a29bfe', label: 'Đang xử lý' };
      case 'Resolved': return { icon: 'checkmark-circle' as const, color: '#00cec9', label: 'Đã giải quyết' };
      default: return { icon: 'help-circle' as const, color: '#8b8fa3', label: s };
    }
  };

  return (
    <ScrollView style={s.container} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#a29bfe" />}>
      {/* Report Form */}
      <View style={s.card}>
        <View style={s.cardHeader}>
          <Ionicons name="flag" size={20} color="#ff6b6b" />
          <Text style={s.cardTitle}>Báo cáo sự cố</Text>
        </View>

        <FormPicker
          control={control}
          name="roomID"
          label="Phòng chiếu"
          placeholder="Chọn phòng..."
          options={rooms.map(r => ({ value: r.roomID, label: r.roomName }))}
          icon="location-outline"
        />

        <FormTextArea
          control={control}
          name="description"
          label="Mô tả sự cố"
          placeholder="Mô tả chi tiết sự cố xảy ra..."
        />

        <GradientButton
          onPress={handleSubmit(onSubmit)}
          label="Gửi báo cáo"
          loading={isSubmitting}
          icon="paper-plane"
        />
      </View>

      {/* Recent Incidents */}
      {incidents.length > 0 && (
        <View style={s.section}>
          <Text style={s.sectionTitle}>SỰ CỐ GẦN ĐÂY</Text>
          {incidents.slice(0, 8).map((inc) => {
            const st = getStatusInfo(inc.status);
            return (
              <View key={inc.incidentID} style={s.incidentItem}>
                <View style={[s.incidentIcon, { backgroundColor: `${st.color}15` }]}>
                  <Ionicons name={st.icon} size={20} color={st.color} />
                </View>
                <View style={s.incidentInfo}>
                  <Text style={s.incidentRoom}>{inc.roomName}</Text>
                  <Text style={s.incidentDesc} numberOfLines={2}>{inc.description}</Text>
                  <View style={s.incidentMeta}>
                    <View style={[s.statusBadge, { backgroundColor: `${st.color}18` }]}>
                      <Text style={[s.statusText, { color: st.color }]}>{st.label}</Text>
                    </View>
                    <Text style={s.incidentDate}>{fmtDate(inc.reportedAt)}</Text>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f1117', padding: 16 },
  card: { backgroundColor: '#1a1d27', borderRadius: 16, borderWidth: 1, borderColor: '#2a2e3d', padding: 20, marginBottom: 20 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#e4e6f0' },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: '#8b8fa3', letterSpacing: 1, marginBottom: 10 },
  incidentItem: { flexDirection: 'row', gap: 12, backgroundColor: '#1a1d27', borderRadius: 14, borderWidth: 1, borderColor: '#2a2e3d', padding: 14, marginBottom: 8 },
  incidentIcon: { width: 42, height: 42, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  incidentInfo: { flex: 1 },
  incidentRoom: { fontSize: 15, fontWeight: '700', color: '#e4e6f0', marginBottom: 3 },
  incidentDesc: { fontSize: 13, color: '#8b8fa3', lineHeight: 18, marginBottom: 8 },
  incidentMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  statusText: { fontSize: 11, fontWeight: '600' },
  incidentDate: { fontSize: 11, color: '#8b8fa3' },
});
