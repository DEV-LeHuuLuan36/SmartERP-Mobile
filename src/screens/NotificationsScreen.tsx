import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';

import { ScreenHeader } from '../components/ScreenHeader';
import type { AppTabParamList } from '../navigation/AppNavigator';
import { loadNotifications, markAllRead, markRead } from '../store/notificationSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import type { AppNotification } from '../types/erp';
import { colors, radius, shadows, spacing, typography } from '../theme/theme';

type Props = BottomTabScreenProps<AppTabParamList, 'Notifications'>;
type NotificationFilter = 'all' | 'unread';
type NotificationIconName = keyof typeof Ionicons.glyphMap;

const getNotificationIcon = (item: AppNotification): NotificationIconName => {
  try {
    const data = item.data_json ? JSON.parse(item.data_json) as { type?: string } : {};
    if (data.type === 'inventory') return 'cube-outline';
    if (data.type === 'checkin') return 'location-outline';
    if (data.type === 'system') return 'megaphone-outline';
  } catch {
    // Optional payloads must not block rendering the notification list.
  }
  return 'notifications-outline';
};

const formatNotificationTime = (item: AppNotification): string => {
  const value = item.sent_time ?? Date.parse(item.received_at);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Vừa nhận';
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const NotificationsScreen = (_props: Props) => {
  const dispatch = useAppDispatch();
  const { items, unreadCount, loading, error } = useAppSelector((state) => state.notifications);
  const [filter, setFilter] = useState<NotificationFilter>('all');

  useEffect(() => {
    void dispatch(loadNotifications());
  }, [dispatch]);

  const visibleItems = useMemo(
    () => (filter === 'unread' ? items.filter((item) => !item.is_read) : items),
    [filter, items],
  );

  const handleNotificationPress = (item: AppNotification): void => {
    if (item.id && !item.is_read) {
      void dispatch(markRead(item.id));
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScreenHeader
        title="Thông báo"
        subtitle="Cập nhật tồn kho & chấm công"
        right={
          unreadCount > 0 ? (
            <Pressable
              accessibilityLabel="Đọc tất cả thông báo"
              testID="notification-mark-all-read"
              onPress={() => void dispatch(markAllRead())}
              style={styles.readAllButton}
            >
              <Ionicons name="checkmark-done-outline" size={17} color={colors.accent} />
              <Text style={styles.readAllText}>Đọc tất cả</Text>
            </Pressable>
          ) : (
            <View style={styles.headerSpacer} />
          )
        }
      />

      <View style={styles.body}>
        <View style={styles.filterTabs} accessibilityRole="tablist">
          {([
            { key: 'all', label: 'Tất cả', count: items.length },
            { key: 'unread', label: 'Chưa đọc', count: unreadCount },
          ] as const).map((tab) => (
            <Pressable
              key={tab.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: filter === tab.key }}
              accessibilityLabel={`Lọc thông báo ${tab.label}`}
              testID={`notification-filter-${tab.key}`}
              onPress={() => setFilter(tab.key)}
              style={[styles.filterTab, filter === tab.key && styles.filterTabActive]}
            >
              <Text style={filter === tab.key ? styles.filterTabTextActive : styles.filterTabText}>
                {tab.label}
              </Text>
              <Text style={filter === tab.key ? styles.filterCountActive : styles.filterCount}>
                {tab.count}
              </Text>
            </Pressable>
          ))}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <FlatList
          data={visibleItems}
          keyExtractor={(item, index) => String(item.id ?? `${item.received_at}-${index}`)}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            visibleItems.length === 0 && styles.emptyListContent,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={() => void dispatch(loadNotifications())}
              colors={[colors.accent]}
              tintColor={colors.accent}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Ionicons name="notifications-off-outline" size={30} color={colors.mutedText} />
              </View>
              <Text style={styles.emptyTitle}>Chưa có thông báo mới</Text>
              <Text style={styles.emptyDescription}>
                Cảnh báo tồn kho và cập nhật vận hành sẽ xuất hiện tại đây.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.is_read ? '' : 'Chưa đọc: '}${item.title}`}
              testID={`notification-item-${item.id ?? item.received_at}`}
              onPress={() => handleNotificationPress(item)}
              style={[styles.notification, !item.is_read && styles.notificationUnread]}
            >
              <View style={[styles.notificationIcon, !item.is_read && styles.notificationIconUnread]}>
                <Ionicons
                  name={getNotificationIcon(item)}
                  size={20}
                  color={item.is_read ? colors.mutedText : colors.accent}
                />
              </View>
              <View style={styles.notificationContent}>
                <View style={styles.notificationTitleRow}>
                  <Text style={styles.notificationTitle} numberOfLines={2}>{item.title}</Text>
                  {!item.is_read ? <View style={styles.unreadDot} /> : null}
                </View>
                <Text style={styles.notificationBody}>{item.body}</Text>
                <Text style={styles.notificationTime}>{formatNotificationTime(item)}</Text>
              </View>
            </Pressable>
          )}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1, backgroundColor: colors.background },
  headerSpacer: { width: 92, height: 38 },
  readAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  readAllText: { color: colors.accent, fontSize: typography.xs, fontWeight: '800' },
  filterTabs: {
    flexDirection: 'row',
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: '#EEF2F7',
    padding: spacing.xs,
  },
  filterTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
  },
  filterTabActive: { backgroundColor: colors.surface, ...shadows.card },
  filterTabText: { color: colors.mutedText, fontSize: typography.sm, fontWeight: '700' },
  filterTabTextActive: { color: colors.primary, fontSize: typography.sm, fontWeight: '800' },
  filterCount: { color: colors.mutedText, fontSize: typography.xs, fontWeight: '700' },
  filterCountActive: { color: colors.accent, fontSize: typography.xs, fontWeight: '900' },
  error: { marginHorizontal: spacing.lg, marginTop: spacing.md, color: colors.error, fontSize: typography.sm },
  listContent: { padding: spacing.lg, paddingTop: spacing.md, paddingBottom: 32 },
  emptyListContent: { flexGrow: 1 },
  emptyState: { alignItems: 'center', justifyContent: 'center', flex: 1, paddingHorizontal: spacing.xl },
  emptyIcon: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 68,
    height: 68,
    borderRadius: radius.pill,
    backgroundColor: '#E2E8F0',
  },
  emptyTitle: { marginTop: spacing.lg, color: colors.primary, fontSize: typography.lg, fontWeight: '800' },
  emptyDescription: {
    maxWidth: 300,
    marginTop: spacing.sm,
    color: colors.mutedText,
    fontSize: typography.sm,
    lineHeight: 20,
    textAlign: 'center',
  },
  notification: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: spacing.md,
    ...shadows.card,
  },
  notificationUnread: { borderLeftWidth: 4, borderLeftColor: colors.accent },
  notificationIcon: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    backgroundColor: '#F1F5F9',
    marginRight: spacing.md,
  },
  notificationIconUnread: { backgroundColor: colors.pastelBlue },
  notificationContent: { flex: 1 },
  notificationTitleRow: { flexDirection: 'row', alignItems: 'flex-start' },
  notificationTitle: { flex: 1, color: colors.primary, fontSize: typography.md, fontWeight: '800', lineHeight: 21 },
  unreadDot: {
    width: 8,
    height: 8,
    marginTop: 6,
    marginLeft: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  notificationBody: { marginTop: spacing.sm, color: colors.mutedText, fontSize: typography.sm, lineHeight: 20 },
  notificationTime: { marginTop: spacing.sm, color: colors.mutedText, fontSize: typography.xs },
});
