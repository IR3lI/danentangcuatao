import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { api } from '../../services/api';

type Showtime = { showtimeID: number; movieTitle: string; roomName: string; startTime: string; endTime: string };

/**
 * Màn hình Lịch chiếu - Hiển thị danh sách suất chiếu phim trong ngày.
 * Đánh dấu suất đang chiếu và sắp chiếu bằng màu sắc khác nhau.
 */
export default function ScheduleScreen() {
  const [data, setData] = useState<Showtime[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  /** Tải danh sách suất chiếu hôm nay từ API */
  const load = useCallback(async () => {
    const d = await api<Showtime[]>('/showtime/today');
    if (d) setData(d);
  }, []);

  /** Tự động tải lại khi tab được focus */
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };
  /** Format giờ hiển thị dạng HH:mm */
  const fmtTime = (d: string) => new Date(d).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

  /** Kiểm tra suất chiếu có đang diễn ra không */
  const isNow = (start: string, end: string) => {
    const now = new Date();
    return now >= new Date(start) && now <= new Date(end);
  };

  return (
    <ScrollView style={s.container} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#a29bfe" />}>
      {data.length === 0 ? (
        <View style={s.empty}>
          <Ionicons name="calendar-outline" size={48} color="#8b8fa3" />
          <Text style={s.emptyText}>Không có suất chiếu hôm nay</Text>
        </View>
      ) : (
        data.map((st) => (
          <View key={st.showtimeID} style={[s.item, isNow(st.startTime, st.endTime) && s.itemNow]}>
            <View style={[s.timeBadge, isNow(st.startTime, st.endTime) && s.timeBadgeNow]}>
              <Text style={s.timeText}>{fmtTime(st.startTime)}</Text>
              <Text style={s.timeSub}>{fmtTime(st.endTime)}</Text>
            </View>
            <View style={s.info}>
              <Text style={s.title}>{st.movieTitle}</Text>
              <View style={s.metaRow}>
                <Ionicons name="location-outline" size={14} color="#8b8fa3" />
                <Text style={s.meta}>{st.roomName}</Text>
              </View>
              {isNow(st.startTime, st.endTime) && (
                <View style={s.nowBadge}>
                  <View style={s.nowDot} />
                  <Text style={s.nowText}>Đang chiếu</Text>
                </View>
              )}
            </View>
          </View>
        ))
      )}
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f1117', padding: 16 },
  empty: { alignItems: 'center', paddingTop: 80 },
  emptyText: { color: '#8b8fa3', marginTop: 12, fontSize: 15 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, backgroundColor: '#1a1d27', borderRadius: 16, borderWidth: 1, borderColor: '#2a2e3d', marginBottom: 10 },
  itemNow: { borderColor: '#6c5ce7', backgroundColor: 'rgba(108,92,231,0.06)' },
  timeBadge: { backgroundColor: '#6c5ce7', borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center', minWidth: 64 },
  timeBadgeNow: { backgroundColor: '#00cec9' },
  timeText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  timeSub: { color: 'rgba(255,255,255,0.6)', fontSize: 11, marginTop: 2 },
  info: { flex: 1 },
  title: { fontSize: 16, fontWeight: '700', color: '#e4e6f0', marginBottom: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { fontSize: 13, color: '#8b8fa3' },
  nowBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  nowDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#00cec9' },
  nowText: { fontSize: 12, color: '#00cec9', fontWeight: '600' },
});
