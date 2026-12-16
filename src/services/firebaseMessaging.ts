import { Alert, PermissionsAndroid, Platform, ToastAndroid } from 'react-native';
import {
  AuthorizationStatus,
  getInitialNotification,
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  requestPermission,
  type RemoteMessage,
} from '@react-native-firebase/messaging';

import { getNotificationByMessageId, saveNotification } from '../database/sqlite';
import {
  addNotification,
  loadNotifications,
  requestNotificationsNavigation,
  setFcmToken,
} from '../store/notificationSlice';
import type { AppDispatch } from '../store/store';
import { logger } from '../utils/logger';

const messageToNotification = (
  message: RemoteMessage,
): Omit<import('../types/erp').AppNotification, 'id'> => ({
  title: message.notification?.title ?? 'Thông báo SmartERP',
  body: message.notification?.body ?? 'Bạn có thông báo mới.',
  data_json: message.data ? JSON.stringify(message.data) : null,
  message_id: message.messageId ?? null,
  sent_time: message.sentTime ?? null,
  is_read: false,
  received_at: new Date().toISOString(),
});

export const requestNotificationPermission = async (): Promise<boolean> => {
  try {
    if (Platform.OS === 'android' && Platform.Version >= 33) {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );

      if (result !== PermissionsAndroid.RESULTS.GRANTED) {
        return false;
      }
    }

    const authorizationStatus = await requestPermission(getMessaging());
    return (
      authorizationStatus === AuthorizationStatus.AUTHORIZED ||
      authorizationStatus === AuthorizationStatus.PROVISIONAL
    );
  } catch (error) {
    logger.warn('FCM permission unavailable on this device.', error);
    return false;
  }
};

export const getFcmToken = async (): Promise<string | null> => {
  try {
    const granted = await requestNotificationPermission();
    if (!granted) {
      return null;
    }

    return await getToken(getMessaging());
  } catch (error) {
    logger.warn('FCM token unavailable on this device.', error);
    return null;
  }
};

const persistAndDispatch = async (
  dispatch: AppDispatch,
  message: RemoteMessage,
  navigateToNotifications = false,
): Promise<void> => {
  const messageId = message.messageId?.trim();
  if (messageId && await getNotificationByMessageId(messageId)) {
    await dispatch(loadNotifications());
    if (navigateToNotifications) {
      dispatch(requestNotificationsNavigation());
    }
    return;
  }

  const saved = await saveNotification(messageToNotification(message));
  dispatch(addNotification(saved));
  if (navigateToNotifications) {
    dispatch(requestNotificationsNavigation());
  }
};

export const refreshFcmToken = async (dispatch: AppDispatch): Promise<string | null> => {
  const token = await getFcmToken();
  dispatch(setFcmToken(token));
  return token;
};

export const initializeFirebaseMessaging = async (
  dispatch: AppDispatch,
): Promise<() => void> => {
  const subscriptions: (() => void)[] = [];

  try {
    await refreshFcmToken(dispatch);

    subscriptions.push(
      onTokenRefresh(getMessaging(), (nextToken) => {
        dispatch(setFcmToken(nextToken));
      }),
    );

    subscriptions.push(
      onMessage(getMessaging(), async (message) => {
        await persistAndDispatch(dispatch, message);
        const title = message.notification?.title ?? 'Thông báo SmartERP';
        const body = message.notification?.body ?? 'Bạn có thông báo mới.';
        if (Platform.OS === 'android') {
          ToastAndroid.show(`${title}: ${body}`, ToastAndroid.LONG);
        } else {
          Alert.alert(title, body);
        }
      }),
    );

    subscriptions.push(
      onNotificationOpenedApp(getMessaging(), async (message) => {
        await persistAndDispatch(dispatch, message, true);
      }),
    );

    const initialNotification = await getInitialNotification(getMessaging());
    if (initialNotification) {
      await persistAndDispatch(dispatch, initialNotification, true);
    }
  } catch (error) {
    logger.warn('Firebase Messaging is unavailable on this device.', error);
  }

  return () => {
    subscriptions.forEach((unsubscribe) => unsubscribe());
  };
};

export const handleBackgroundMessage = async (
  message: RemoteMessage,
): Promise<void> => {
  try {
    await saveNotification(messageToNotification(message));
  } catch (error) {
    logger.warn('Could not persist background notification.', error);
  }
};
