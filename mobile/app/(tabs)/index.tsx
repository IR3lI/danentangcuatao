import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { api } from '../../services/api';

type Alert = { message: string; type: string; severity: string };
type Showtime = { showtimeID: number; movieTitle: string; roomName: string; startTime: string; endTime: string };

/**
 * Màn hình Trang chủ (Dashboard) - Hiển thị tổng quan:
 * - Số suất chiếu hôm nay và công việc chờ xử lý
 * - Danh sách cảnh báo thiết bị (tồn kho thấp, bảo trì đến hạn)
 */
export default function HomeScreen() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [showtimes, setShowtimes] = useState<Showtime[]>([]);
  const [pendingTasks, setPendingTasks] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  /** Tải dữ liệu dashboard: cảnh báo, suất chiếu hôm nay, số task chờ */
  const load = useCallback(async () => {
    const [a, s, m] = await Promise.all([api<Alert[]>('/equipment/alerts'), api<Showtime[]>('/showtime/today'), api<any[]>('/maintenance')]);
    if (a) setAlerts(a);
    if (s) setShowtimes(s);
    if (m) setPendingTasks(m.filter((x: any) => x.status !== 'Completed').length);
  }, []);

  /** Tự động tải lại dữ liệu mỗi khi tab được focus */
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const fmtTime = (d: string) => new Date(d).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

  return (
    <ScrollView style={s.container} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#a29bfe" />}>
      {/* Stats */}
      <View style={s.statsRow}>
        <View style={s.statCard}>
          <Text style={[s.statVal, { color: '#a29bfe' }]}>{showtimes.length}</Text>
          <Text style={s.statLabel}>Suất chiếu hôm nay</Text>
        </View>
        <View style={s.statCard}>
          <Text style={[s.statVal, { color: '#fdcb6e' }]}>{pendingTasks}</Text>
          <Text style={s.statLabel}>Công việc chờ</Text>
        </View>
      </View>

      {/* Alerts */}
      {alerts.length > 0 && (
        <View style={s.section}>
          <Text style={s.sectionTitle}>
            <Ionicons name="notifications" size={14} color="#fdcb6e" /> CẢNH BÁO ({alerts.length})
          </Text>
          {alerts.slice(0, 4).map((a, i) => (
            <View key={i} style={[s.alertItem, a.severity === 'Critical' && s.alertCritical]}>
              <Ionicons name={a.type === 'LowStock' ? 'cube-outline' : 'build-outline'} size={18} color={a.severity === 'Critical' ? '#ff6b6b' : '#fdcb6e'} />
              <Text style={s.alertText}>{a.message}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Upcoming Showtimes */}
      {showtimes.length > 0 && (
        <View style={s.section}>
          <Text style={s.sectionTitle}>
            <Ionicons name="film" size={14} color="#a29bfe" /> SUẤT CHIẾU SẮP TỚI
          </Text>
          {showtimes.slice(0, 4).map((st) => (
            <View key={st.showtimeID} style={s.scheduleItem}>
              <View style={s.timeBadge}>
                <Text style={s.timeText}>{fmtTime(st.startTime)}</Text>
                <Text style={s.timeSmall}>{fmtTime(st.endTime)}</Text>
              </View>
              <View style={s.scheduleInfo}>
                <Text style={s.scheduleTitle}>{st.movieTitle}</Text>
                <Text style={s.scheduleMeta}>
                  <Ionicons name="location-outline" size={12} /> {st.roomName}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f1117', padding: 16 },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  statCard: { flex: 1, backgroundColor: '#1a1d27', borderRadius: 16, borderWidth: 1, borderColor: '#2a2e3d', padding: 20, alignItems: 'center' },
  statVal: { fontSize: 32, fontWeight: '800' },
  statLabel: { fontSize: 12, color: '#8b8fa3', marginTop: 4 },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: '#8b8fa3', letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' },
  alertItem: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, marginBottom: 6, backgroundColor: 'rgba(253,203,110,0.06)', borderWidth: 1, borderColor: 'rgba(253,203,110,0.15)' },
  alertCritical: { backgroundColor: 'rgba(255,107,107,0.06)', borderColor: 'rgba(255,107,107,0.15)' },
  alertText: { flex: 1, fontSize: 13, color: '#e4e6f0', lineHeight: 18 },
  scheduleItem: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, backgroundColor: '#1a1d27', borderRadius: 14, borderWidth: 1, borderColor: '#2a2e3d', marginBottom: 8 },
  timeBadge: { backgroundColor: '#6c5ce7', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, alignItems: 'center', minWidth: 60 },
  timeText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  timeSmall: { color: 'rgba(255,255,255,0.6)', fontSize: 11 },
  scheduleInfo: { flex: 1 },
  scheduleTitle: { fontSize: 15, fontWeight: '700', color: '#e4e6f0', marginBottom: 3 },
  scheduleMeta: { fontSize: 12, color: '#8b8fa3' },
});
