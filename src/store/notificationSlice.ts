import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  saveNotification,
} from '../database/sqlite';
import type { AppNotification } from '../types/erp';

interface NotificationState {
  fcmToken: string | null;
  items: AppNotification[];
  unreadCount: number;
  navigationRequest: number;
  loading: boolean;
  error: string | null;
}

const initialState: NotificationState = {
  fcmToken: null,
  items: [],
  unreadCount: 0,
  navigationRequest: 0,
  loading: false,
  error: null,
};

const withUnreadCount = (items: AppNotification[]) => ({
  items,
  unreadCount: items.filter((item) => !item.is_read).length,
});

export const loadNotifications = createAsyncThunk(
  'notifications/loadNotifications',
  async () => getNotifications(),
);

export const addLocalNotification = createAsyncThunk(
  'notifications/addLocalNotification',
  async (payload: Pick<AppNotification, 'title' | 'body' | 'data_json'>) =>
    saveNotification({
      ...payload,
      is_read: false,
      received_at: new Date().toISOString(),
    }),
);

export const markAllRead = createAsyncThunk(
  'notifications/markAllRead',
  async () => {
    await markAllNotificationsRead();
    return getNotifications();
  },
);

export const markRead = createAsyncThunk(
  'notifications/markRead',
  async (id: number) => {
    await markNotificationRead(id);
    return getNotifications();
  },
);

const notificationSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    setFcmToken: (state, action: PayloadAction<string | null>) => {
      state.fcmToken = action.payload;
    },
    addNotification: (state, action: PayloadAction<AppNotification>) => {
      const nextItems = [action.payload, ...state.items];
      Object.assign(state, withUnreadCount(nextItems));
    },
    requestNotificationsNavigation: (state) => {
      state.navigationRequest += 1;
    },
    clearNotificationsNavigation: (state) => {
      state.navigationRequest = 0;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadNotifications.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loadNotifications.fulfilled, (state, action) => {
        state.loading = false;
        Object.assign(state, withUnreadCount(action.payload));
      })
      .addCase(loadNotifications.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message ?? 'Không thể tải thông báo.';
      })
      .addCase(addLocalNotification.fulfilled, (state, action) => {
        const nextItems = [action.payload, ...state.items];
        Object.assign(state, withUnreadCount(nextItems));
      })
      .addCase(markAllRead.fulfilled, (state, action) => {
        Object.assign(state, withUnreadCount(action.payload));
      })
      .addCase(markRead.fulfilled, (state, action) => {
        Object.assign(state, withUnreadCount(action.payload));
      });
  },
});

export const {
  setFcmToken,
  addNotification,
  requestNotificationsNavigation,
  clearNotificationsNavigation,
} = notificationSlice.actions;
export default notificationSlice.reducer;
