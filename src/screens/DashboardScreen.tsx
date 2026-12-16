import React, { useMemo } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';

import { ScreenHeader } from '../components/ScreenHeader';
import type { AppTabParamList } from '../navigation/AppNavigator';
import { logout } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { syncPendingCheckIns } from '../store/checkInSlice';
import { syncPendingInventory } from '../store/inventorySlice';
import { colors, radius, shadows, spacing, typography } from '../theme/theme';

type Props = BottomTabScreenProps<AppTabParamList, 'Dashboard'>;
type StatIcon = 'cube-outline' | 'layers-outline' | 'cloud-upload-outline' | 'location-outline';

export const DashboardScreen = ({ navigation }: Props) => {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const products = useAppSelector((state) => state.inventory.products);
  const pendingInventory = useAppSelector((state) => state.inventory.pendingCount);
  const checkIns = useAppSelector((state) => state.checkIn.items);
  const [syncing, setSyncing] = React.useState(false);
  const [menuVisible, setMenuVisible] = React.useState(false);

  const todayCheckIns = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return checkIns.filter((item) => item.created_at.startsWith(today)).length;
  }, [checkIns]);

  const totalQuantity = products.reduce((sum, product) => sum + product.quantity, 0);

  const syncAll = async (): Promise<void> => {
    setSyncing(true);
    await Promise.all([dispatch(syncPendingInventory()), dispatch(syncPendingCheckIns())]);
    setSyncing(false);
  };

  const handleLogout = async (): Promise<void> => {
    await dispatch(logout());
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScreenHeader
        title="Tổng quan"
        subtitle={`Xin chào, ${user?.name ?? 'bạn'}`}
        right={
          <Pressable
            accessibilityLabel="Mở menu tài khoản"
            testID="dashboard-avatar-menu"
            onPress={() => setMenuVisible(true)}
            style={styles.avatar}
          >
            <Text style={styles.avatarText}>{user?.name?.charAt(0) ?? 'S'}</Text>
          </Pressable>
        }
      />

      <View style={styles.body}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.statsGrid}>
          <StatCard label="Tổng số SKU" value={products.length} icon="cube-outline" iconBackground={colors.pastelBlue} iconColor={colors.accent} />
          <StatCard label="Tổng tồn kho" value={totalQuantity} icon="layers-outline" iconBackground={colors.pastelTeal} iconColor="#0F766E" />
          <StatCard label="Phiếu chờ đồng bộ" value={pendingInventory} icon="cloud-upload-outline" iconBackground={colors.pastelOrange} iconColor={colors.warning} />
          <StatCard label="Check-in hôm nay" value={todayCheckIns} icon="location-outline" iconBackground={colors.pastelPurple} iconColor="#7C3AED" />
        </View>

        <Text style={styles.sectionTitle}>Thao tác nhanh</Text>
        <View style={styles.actions}>
          <QuickAction
            icon="qr-code-outline"
            label="Quét mã kiểm kho"
            description="Mở camera để tra cứu SKU nhanh"
            onPress={() => navigation.navigate('Inventory', { openScanner: true })}
          />
          <QuickAction
            icon="locate-outline"
            label="Chấm công GPS"
            description="Ghi nhận vị trí làm việc hiện tại"
            onPress={() => navigation.navigate('CheckIn')}
          />
          <QuickAction
            icon="cloud-upload-outline"
            label={syncing ? 'Đang đồng bộ...' : 'Đồng bộ tất cả dữ liệu chờ'}
            description="Đẩy phiếu kho và check-in lên hệ thống"
            onPress={() => void syncAll()}
            disabled={syncing}
          />
        </View>
        </ScrollView>
      </View>

      <Modal visible={menuVisible} transparent animationType="fade" onRequestClose={() => setMenuVisible(false)}>
        <Pressable style={styles.menuBackdrop} onPress={() => setMenuVisible(false)}>
          <Pressable style={styles.menuCard} onPress={() => undefined}>
            <View style={styles.menuIdentity}>
              <View style={styles.menuAvatar}><Text style={styles.avatarText}>{user?.name?.charAt(0) ?? 'S'}</Text></View>
              <View>
                <Text style={styles.menuName}>{user?.name ?? 'Người dùng'}</Text>
                <Text style={styles.menuRole}>{user?.role ?? 'USER'}</Text>
              </View>
            </View>
            <Pressable
              accessibilityLabel="Đồng bộ dữ liệu"
              testID="dashboard-menu-sync"
              disabled={syncing}
              onPress={() => { setMenuVisible(false); void syncAll(); }}
              style={styles.menuAction}
            >
              <Ionicons name="cloud-upload-outline" size={20} color={colors.accent} />
              <Text style={styles.menuActionText}>{syncing ? 'Đang đồng bộ...' : 'Đồng bộ dữ liệu'}</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="Đăng xuất"
              testID="dashboard-menu-logout"
              onPress={() => { setMenuVisible(false); void handleLogout(); }}
              style={[styles.menuAction, styles.menuLogout]}
            >
              <Ionicons name="log-out-outline" size={20} color={colors.error} />
              <Text style={[styles.menuActionText, styles.menuLogoutText]}>Đăng xuất</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const StatCard = ({
  label,
  value,
  icon,
  iconBackground,
  iconColor,
}: {
  label: string;
  value: number;
  icon: StatIcon;
  iconBackground: string;
  iconColor: string;
}) => (
  <View style={styles.statCard}>
    <View style={[styles.statIcon, { backgroundColor: iconBackground }]}>
      <Ionicons name={icon} size={20} color={iconColor} />
    </View>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const QuickAction = ({
  icon,
  label,
  description,
  onPress,
  disabled = false,
  destructive = false,
}: {
  icon: 'qr-code-outline' | 'locate-outline' | 'cloud-upload-outline' | 'log-out-outline';
  label: string;
  description: string;
  onPress: () => void;
  disabled?: boolean;
  destructive?: boolean;
}) => (
  <Pressable
    accessibilityLabel={label}
    testID={`dashboard-${label}`}
    disabled={disabled}
    onPress={onPress}
    style={[styles.action, destructive && styles.destructiveAction, disabled && styles.disabled]}
  >
    <View style={[styles.actionIcon, destructive ? styles.destructiveIcon : styles.actionIconBlue]}>
      <Ionicons name={icon} size={21} color={destructive ? colors.error : colors.accent} />
    </View>
    <View style={styles.actionContent}>
      <Text style={[styles.actionText, destructive && styles.destructiveText]}>{label}</Text>
      <Text style={styles.actionDescription}>{description}</Text>
    </View>
    <Ionicons name="chevron-forward" size={20} color={destructive ? colors.error : colors.mutedText} />
  </Pressable>
);

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xl },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  eyebrow: { color: colors.accent, fontSize: typography.xs, fontWeight: '900', letterSpacing: 1 },
  title: { marginTop: spacing.xs, color: colors.primary, fontSize: typography.xl, fontWeight: '900' },
  greeting: { marginTop: spacing.xs, color: colors.mutedText, fontSize: typography.sm },
  logoutButton: { alignItems: 'center', justifyContent: 'center', width: 38, height: 38, borderRadius: radius.pill, backgroundColor: '#FEE2E2' },
  avatar: { alignItems: 'center', justifyContent: 'center', width: 48, height: 48, borderRadius: radius.pill, backgroundColor: colors.primary },
  avatarText: { color: colors.white, fontSize: typography.lg, fontWeight: '800' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  statCard: { width: '47%', minHeight: 142, borderRadius: radius.lg, backgroundColor: colors.surface, padding: spacing.lg, ...shadows.card },
  statIcon: { alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: radius.pill },
  statValue: { marginTop: spacing.md, color: colors.primary, fontSize: typography.xl, fontWeight: '900' },
  statLabel: { marginTop: spacing.xs, color: colors.mutedText, fontSize: typography.sm, lineHeight: 19 },
  notificationStrip: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, padding: spacing.md, ...shadows.card },
  notificationIcon: { alignItems: 'center', justifyContent: 'center', width: 34, height: 34, borderRadius: radius.pill, backgroundColor: colors.pastelBlue },
  notificationText: { flex: 1, marginLeft: spacing.sm, color: colors.primary, fontSize: typography.sm, fontWeight: '700' },
  notificationCount: { color: colors.accent, fontSize: typography.md, fontWeight: '900' },
  sectionTitle: { marginTop: spacing.xl, marginBottom: spacing.md, color: colors.primary, fontSize: typography.lg, fontWeight: '800' },
  actions: { gap: spacing.md },
  action: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: spacing.md, ...shadows.card },
  actionIcon: { alignItems: 'center', justifyContent: 'center', width: 42, height: 42, borderRadius: radius.md },
  actionIconBlue: { backgroundColor: colors.pastelBlue },
  destructiveIcon: { backgroundColor: '#FEE2E2' },
  actionContent: { flex: 1, marginHorizontal: spacing.md },
  actionText: { color: colors.primary, fontSize: typography.md, fontWeight: '800' },
  actionDescription: { marginTop: 2, color: colors.mutedText, fontSize: typography.xs },
  destructiveAction: { borderColor: '#FECACA' },
  destructiveText: { color: colors.error },
  disabled: { opacity: 0.55 },
  body: { flex: 1, backgroundColor: colors.background },
  menuBackdrop: { flex: 1, alignItems: 'flex-end', backgroundColor: 'rgba(15, 23, 42, 0.18)', paddingTop: 92, paddingRight: spacing.lg },
  menuCard: { width: 276, borderRadius: radius.lg, backgroundColor: colors.surface, padding: spacing.md, ...shadows.floating },
  menuIdentity: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: spacing.md },
  menuAvatar: { alignItems: 'center', justifyContent: 'center', width: 42, height: 42, marginRight: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.primary },
  menuName: { color: colors.primary, fontSize: typography.sm, fontWeight: '800' },
  menuRole: { marginTop: 2, color: colors.mutedText, fontSize: typography.xs, fontWeight: '700' },
  menuAction: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  menuActionText: { color: colors.primary, fontSize: typography.sm, fontWeight: '700' },
  menuLogout: { borderTopWidth: 1, borderTopColor: colors.border },
  menuLogoutText: { color: colors.error },
});
