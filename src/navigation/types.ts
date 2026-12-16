import type { NavigatorScreenParams } from '@react-navigation/native';
import { createNavigationContainerRef } from '@react-navigation/native';

export type AppTabParamList = {
  Dashboard: undefined;
  Inventory: { openScanner?: boolean } | undefined;
  CheckIn: undefined;
  Notifications: undefined;
};

export type RootStackParamList = {
  Login: undefined;
  Main: NavigatorScreenParams<AppTabParamList> | undefined;
};

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export const navigateToNotifications = (): void => {
  if (navigationRef.isReady()) {
    navigationRef.navigate('Main', { screen: 'Notifications' });
  }
};
