import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ErrorBoundary } from './src/components/ErrorBoundary';
import { initDatabase } from './src/database/sqlite';
import { AppNavigator } from './src/navigation/AppNavigator';
import { initializeFirebaseMessaging } from './src/services/firebaseMessaging';
import { registerDeviceTokenApi } from './src/services/api';
import { restoreSession } from './src/store/authSlice';
import { loadCheckIns } from './src/store/checkInSlice';
import { useAppDispatch, useAppSelector } from './src/store/hooks';
import { loadInventoryData } from './src/store/inventorySlice';
import { loadNotifications } from './src/store/notificationSlice';
import { clearNotificationsNavigation } from './src/store/notificationSlice';
import { navigateToNotifications } from './src/navigation/types';
import { store } from './src/store/store';
import { logger } from './src/utils/logger';

const AppBootstrap = () => {
  const dispatch = useAppDispatch();
  const navigationRequest = useAppSelector((state) => state.notifications.navigationRequest);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const fcmToken = useAppSelector((state) => state.notifications.fcmToken);

  useEffect(() => {
    if (isAuthenticated && navigationRequest > 0) {
      navigateToNotifications();
      dispatch(clearNotificationsNavigation());
    }
  }, [dispatch, isAuthenticated, navigationRequest]);

  useEffect(() => {
    if (!isAuthenticated || !fcmToken) {
      return;
    }

    if (__DEV__) {
      console.log('[FCM_TOKEN]', fcmToken);
    }

    void registerDeviceTokenApi(fcmToken).catch((error) => {
      logger.warn('FCM token could not be registered after sign-in.', error);
    });
  }, [fcmToken, isAuthenticated]);

  useEffect(() => {
    let unsubscribeMessaging: (() => void) | undefined;

    const bootstrap = async (): Promise<void> => {
      try {
        await initDatabase();
        await dispatch(restoreSession());
        await Promise.all([
          dispatch(loadInventoryData()),
          dispatch(loadCheckIns()),
          dispatch(loadNotifications()),
        ]);
        unsubscribeMessaging = await initializeFirebaseMessaging(dispatch);
      } catch (error) {
        logger.warn('SmartERP bootstrap completed with a recoverable error.', error);
      }
    };

    void bootstrap();

    return () => {
      unsubscribeMessaging?.();
    };
  }, [dispatch]);

  return (
    <View style={styles.container}>
      <AppNavigator />
    </View>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <Provider store={store}>
          <AppBootstrap />
        </Provider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});
