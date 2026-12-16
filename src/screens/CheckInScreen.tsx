import * as Location from 'expo-location';
import React, { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';

import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { ScreenHeader } from '../components/ScreenHeader';
import { WAREHOUSE_LOCATION } from '../config/env';
import type { AppTabParamList } from '../navigation/AppNavigator';
import { calculateDistanceMeters } from '../utils/geo';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { loadCheckIns, performCheckIn, syncPendingCheckIns } from '../store/checkInSlice';
import { colors, radius, shadows, spacing, typography } from '../theme/theme';

type Props = BottomTabScreenProps<AppTabParamList, 'CheckIn'>;
interface Coordinates { latitude: number; longitude: number }

export const CheckInScreen = (_props: Props) => {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const { items, pendingCount, loading, syncing, error } = useAppSelector((state) => state.checkIn);
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [isValidLocation, setIsValidLocation] = useState<boolean | null>(null);
  const [scannerVisible, setScannerVisible] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [locating, setLocating] = useState(false);

  useEffect(() => { void dispatch(loadCheckIns()); }, [dispatch]);

  const getCurrentLocation = async (): Promise<void> => {
    try {
      setLocating(true);
      setMessage('');
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== Location.PermissionStatus.GRANTED) {
        setMessage('Bạn cần cấp quyền vị trí để chấm công GPS.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const nextCoordinates = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      const nextDistance = calculateDistanceMeters(WAREHOUSE_LOCATION.latitude, WAREHOUSE_LOCATION.longitude, nextCoordinates.latitude, nextCoordinates.longitude);
      setCoordinates(nextCoordinates);
      setDistance(nextDistance);
      setIsValidLocation(nextDistance <= WAREHOUSE_LOCATION.validRadiusMeters);
    } catch {
      setMessage('Không thể lấy vị trí hiện tại. Hãy thử lại ngoài trời.');
    } finally {
      setLocating(false);
    }
  };

  const saveCheckIn = async (): Promise<void> => {
    if (!coordinates || distance === null || isValidLocation === null) {
      setMessage('Hãy lấy vị trí GPS trước khi lưu check-in.');
      return;
    }
    const result = await dispatch(performCheckIn({ userName: user?.name ?? user?.username ?? 'Người dùng', latitude: coordinates.latitude, longitude: coordinates.longitude, distanceMeters: distance, isValidLocation, photoUri }));
    if (performCheckIn.fulfilled.match(result)) {
      setMessage('Đã lưu check-in offline. Bản ghi đang chờ đồng bộ.');
      setPhotoUri(null);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScreenHeader title="Chấm công GPS" subtitle={WAREHOUSE_LOCATION.label} icon="location" />
      <View style={styles.body}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        <View style={styles.locationCard}>
          <View style={styles.cardHeader}><View><Text style={styles.cardTitle}>Vị trí hiện tại</Text><Text style={styles.cardSubtitle}>Xác thực khoảng cách tới kho</Text></View><Ionicons name="navigate-circle-outline" size={28} color={colors.accent} /></View>
          {coordinates ? <>
            <Text style={styles.coordinate}>{coordinates.latitude.toFixed(6)}, {coordinates.longitude.toFixed(6)}</Text>
            <Text style={styles.distance}>Cách kho {Math.round(distance ?? 0)} mét</Text>
            <View style={[styles.status, isValidLocation ? styles.valid : styles.invalid]}><Ionicons name={isValidLocation ? 'checkmark-circle' : 'alert-circle'} size={16} color={isValidLocation ? colors.success : colors.error} /><Text style={isValidLocation ? styles.validText : styles.invalidText}>{isValidLocation ? 'HỢP LỆ TRONG VÙNG' : 'NGOÀI VÙNG CHO PHÉP'}</Text></View>
          </> : <Text style={styles.muted}>Chưa lấy vị trí GPS.</Text>}
        </View>

        <View style={styles.actionsRow}>
          <Pressable accessibilityLabel="Lấy vị trí GPS hiện tại" testID="checkin-get-location" disabled={locating} onPress={() => void getCurrentLocation()} style={[styles.utilityButton, locating && styles.disabled]}>
            {locating ? <ActivityIndicator color={colors.accent} /> : <Ionicons name="locate-outline" size={21} color={colors.accent} />}<Text style={styles.utilityText}>{locating ? 'Đang lấy...' : 'Lấy vị trí GPS'}</Text>
          </Pressable>
          <Pressable accessibilityLabel="Chụp ảnh minh chứng check-in" testID="checkin-photo" onPress={() => setScannerVisible(true)} style={styles.utilityButton}>
            <Ionicons name="camera-outline" size={21} color={colors.accent} /><Text style={styles.utilityText}>{photoUri ? 'Chụp lại ảnh' : 'Chụp ảnh minh chứng'}</Text>
          </Pressable>
        </View>

        <Pressable accessibilityLabel="Lưu check-in offline" testID="checkin-submit" disabled={loading} onPress={() => void saveCheckIn()} style={[styles.primaryButton, loading && styles.disabled]}>
          <Ionicons name="cloud-upload-outline" size={20} color={colors.white} /><Text style={styles.primaryButtonText}>Lưu check-in offline</Text>
        </Pressable>

        {photoUri ? <Image source={{ uri: photoUri }} style={styles.photo} /> : null}
        {message ? <Text style={styles.success}>{message}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.historyHeader}><View><Text style={styles.sectionTitle}>Lịch sử check-in</Text><Text style={styles.sectionSubtitle}>Các lần ghi nhận gần đây</Text></View><Pressable accessibilityLabel="Đồng bộ check-in" testID="checkin-sync" disabled={syncing} onPress={() => void dispatch(syncPendingCheckIns())}><Text style={styles.link}>{syncing ? 'Đang đồng bộ...' : `Đồng bộ (${pendingCount})`}</Text></Pressable></View>

        {items.length ? items.map((item) => <View key={item.id} style={styles.historyRow}>
          {item.photo_uri ? <Image source={{ uri: item.photo_uri }} style={styles.thumbnail} /> : <View style={styles.thumbnailPlaceholder}><Ionicons name="image-outline" size={20} color={colors.mutedText} /></View>}
          <View style={styles.historyInfo}><Text style={styles.historyDate}>{new Date(item.created_at).toLocaleString('vi-VN')}</Text><Text style={styles.historyCoordinate}>{item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}</Text><View style={[styles.historyBadge, item.is_valid_location ? styles.historyValid : styles.historyInvalid]}><Ionicons name={item.is_valid_location ? 'checkmark-circle-outline' : 'alert-circle-outline'} size={14} color={item.is_valid_location ? colors.success : colors.error} /><Text style={item.is_valid_location ? styles.validText : styles.invalidText}>{item.is_valid_location ? 'Hợp lệ' : 'Ngoài vùng'} · {item.sync_status}</Text></View></View>
        </View>) : <Text style={styles.muted}>Chưa có lịch sử check-in.</Text>}
      </ScrollView>
      </View>

      <BarcodeScannerModal visible={scannerVisible} title="Chụp ảnh check-in" onClose={() => setScannerVisible(false)} onPhotoTaken={(uri) => { setPhotoUri(uri); setScannerVisible(false); }} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 32 },
  locationCard: { marginTop: spacing.xl, borderRadius: radius.lg, backgroundColor: colors.surface, padding: spacing.lg, ...shadows.card },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { color: colors.primary, fontSize: typography.lg, fontWeight: '800' },
  cardSubtitle: { marginTop: spacing.xs, color: colors.mutedText, fontSize: typography.xs },
  coordinate: { marginTop: spacing.lg, color: colors.primary, fontSize: typography.lg, fontWeight: '800' },
  distance: { marginTop: spacing.xs, color: colors.mutedText },
  muted: { marginTop: spacing.md, color: colors.mutedText },
  status: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', marginTop: spacing.md, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  valid: { backgroundColor: '#DCFCE7' },
  invalid: { backgroundColor: '#FEE2E2' },
  validText: { color: colors.success, fontSize: typography.xs, fontWeight: '900' },
  invalidText: { color: colors.error, fontSize: typography.xs, fontWeight: '900' },
  actionsRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  utilityButton: { flex: 1, minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface, paddingHorizontal: spacing.sm, ...shadows.card },
  utilityText: { color: colors.primary, fontSize: typography.sm, fontWeight: '800' },
  primaryButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: spacing.md, borderRadius: radius.md, backgroundColor: colors.accent, padding: spacing.md },
  primaryButtonText: { color: colors.white, fontWeight: '800' },
  disabled: { opacity: 0.55 },
  photo: { width: 110, height: 110, marginTop: spacing.md, borderRadius: radius.md },
  success: { marginTop: spacing.md, color: colors.success, fontSize: typography.sm },
  error: { marginTop: spacing.md, color: colors.error, fontSize: typography.sm },
  historyHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.xxl },
  sectionTitle: { color: colors.primary, fontSize: typography.lg, fontWeight: '800' },
  sectionSubtitle: { marginTop: 2, color: colors.mutedText, fontSize: typography.xs },
  link: { color: colors.accent, fontSize: typography.sm, fontWeight: '800' },
  historyRow: { flexDirection: 'row', marginTop: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, padding: spacing.md, ...shadows.card },
  thumbnail: { width: 56, height: 56, marginRight: spacing.md, borderRadius: radius.sm },
  thumbnailPlaceholder: { alignItems: 'center', justifyContent: 'center', width: 56, height: 56, marginRight: spacing.md, borderRadius: radius.sm, backgroundColor: '#F1F5F9' },
  historyInfo: { flex: 1 },
  historyDate: { color: colors.primary, fontSize: typography.sm, fontWeight: '700' },
  historyCoordinate: { marginTop: spacing.xs, color: colors.mutedText, fontSize: typography.xs },
  historyBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: spacing.xs, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  historyValid: { backgroundColor: '#DCFCE7' },
  historyInvalid: { backgroundColor: '#FEE2E2' },
});
