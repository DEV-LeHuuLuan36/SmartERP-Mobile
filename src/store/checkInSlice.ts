import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import {
  getCheckIns,
  getPendingCheckIns,
  insertCheckIn,
  markCheckInsSynced,
} from '../database/sqlite';
import { syncRecordsApi } from '../services/api';
import type { CheckInInput, CheckInRecord } from '../types/erp';

interface CheckInState {
  items: CheckInRecord[];
  pendingCount: number;
  loading: boolean;
  syncing: boolean;
  error: string | null;
}

const initialState: CheckInState = {
  items: [],
  pendingCount: 0,
  loading: false,
  syncing: false,
  error: null,
};

const loadSnapshot = async () => {
  const [items, pending] = await Promise.all([getCheckIns(), getPendingCheckIns()]);
  return { items, pendingCount: pending.length };
};

export const loadCheckIns = createAsyncThunk('checkIn/loadCheckIns', loadSnapshot);

export const performCheckIn = createAsyncThunk(
  'checkIn/performCheckIn',
  async (payload: CheckInInput, { rejectWithValue }) => {
    try {
      await insertCheckIn(payload);
      return loadSnapshot();
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : 'Không thể lưu check-in.');
    }
  },
);

export const syncPendingCheckIns = createAsyncThunk(
  'checkIn/syncPendingCheckIns',
  async (_, { rejectWithValue }) => {
    try {
      const pending = await getPendingCheckIns();
      if (pending.length) {
        const response = await syncRecordsApi({ type: 'checkins', records: pending });
        if (response.offline) {
          return rejectWithValue('Đang ngoại tuyến — đã lưu cục bộ vào SQLite.');
        }
        if (!response.ok) {
          return rejectWithValue(response.error ?? 'Máy chủ từ chối đồng bộ check-in.');
        }
        await markCheckInsSynced(pending.flatMap((item) => (item.id ? [item.id] : [])));
      }
      return loadSnapshot();
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : 'Đồng bộ check-in thất bại.');
    }
  },
);

const checkInSlice = createSlice({
  name: 'checkIn',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadCheckIns.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loadCheckIns.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload.items;
        state.pendingCount = action.payload.pendingCount;
      })
      .addCase(loadCheckIns.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message ?? 'Không thể tải lịch sử check-in.';
      })
      .addCase(performCheckIn.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(performCheckIn.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload.items;
        state.pendingCount = action.payload.pendingCount;
      })
      .addCase(performCheckIn.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string | undefined) ?? 'Không thể lưu check-in.';
      })
      .addCase(syncPendingCheckIns.pending, (state) => {
        state.syncing = true;
        state.error = null;
      })
      .addCase(syncPendingCheckIns.fulfilled, (state, action) => {
        state.syncing = false;
        state.items = action.payload.items;
        state.pendingCount = action.payload.pendingCount;
      })
      .addCase(syncPendingCheckIns.rejected, (state, action) => {
        state.syncing = false;
        state.error = (action.payload as string | undefined) ?? 'Đồng bộ check-in thất bại.';
      });
  },
});

export default checkInSlice.reducer;
