import { configureStore } from '@reduxjs/toolkit';

import authReducer from './authSlice';
import checkInReducer from './checkInSlice';
import inventoryReducer from './inventorySlice';
import notificationReducer from './notificationSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    inventory: inventoryReducer,
    checkIn: checkInReducer,
    notifications: notificationReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
