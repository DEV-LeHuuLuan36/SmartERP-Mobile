import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import {
  getPendingLogs,
  getProducts,
  getRecentLogs,
  markLogsSynced,
  upsertInventoryTransaction,
} from '../database/sqlite';
import { syncRecordsApi } from '../services/api';
import type { InventoryLog, InventorySlipInput, Product } from '../types/erp';

interface InventoryState {
  products: Product[];
  logs: InventoryLog[];
  pendingCount: number;
  syncing: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: InventoryState = {
  products: [],
  logs: [],
  pendingCount: 0,
  syncing: false,
  loading: false,
  error: null,
};

const loadInventorySnapshot = async () => {
  const [products, logs, pending] = await Promise.all([
    getProducts(),
    getRecentLogs(),
    getPendingLogs(),
  ]);
  return { products, logs, pendingCount: pending.length };
};

export const loadInventoryData = createAsyncThunk(
  'inventory/loadInventoryData',
  loadInventorySnapshot,
);

export const createInventorySlip = createAsyncThunk(
  'inventory/createInventorySlip',
  async (payload: InventorySlipInput, { rejectWithValue }) => {
    try {
      await upsertInventoryTransaction(payload);
      return loadInventorySnapshot();
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : 'Không thể tạo phiếu kho.');
    }
  },
);

export const syncPendingInventory = createAsyncThunk(
  'inventory/syncPendingInventory',
  async (_, { rejectWithValue }) => {
    try {
      const pending = await getPendingLogs();
      if (pending.length) {
        const response = await syncRecordsApi({ type: 'inventory', records: pending });
        if (response.offline) {
          return rejectWithValue('Đang ngoại tuyến — đã lưu cục bộ vào SQLite.');
        }
        if (!response.ok) {
          return rejectWithValue(response.error ?? 'Máy chủ từ chối đồng bộ phiếu kho.');
        }
        await markLogsSynced(pending.flatMap((item) => (item.id ? [item.id] : [])));
      }
      return loadInventorySnapshot();
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : 'Đồng bộ tồn kho thất bại.');
    }
  },
);

const inventorySlice = createSlice({
  name: 'inventory',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadInventoryData.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loadInventoryData.fulfilled, (state, action) => {
        state.loading = false;
        state.products = action.payload.products;
        state.logs = action.payload.logs;
        state.pendingCount = action.payload.pendingCount;
      })
      .addCase(loadInventoryData.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message ?? 'Không thể tải dữ liệu tồn kho.';
      })
      .addCase(createInventorySlip.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createInventorySlip.fulfilled, (state, action) => {
        state.loading = false;
        state.products = action.payload.products;
        state.logs = action.payload.logs;
        state.pendingCount = action.payload.pendingCount;
      })
      .addCase(createInventorySlip.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string | undefined) ?? 'Không thể tạo phiếu kho.';
      })
      .addCase(syncPendingInventory.pending, (state) => {
        state.syncing = true;
        state.error = null;
      })
      .addCase(syncPendingInventory.fulfilled, (state, action) => {
        state.syncing = false;
        state.products = action.payload.products;
        state.logs = action.payload.logs;
        state.pendingCount = action.payload.pendingCount;
      })
      .addCase(syncPendingInventory.rejected, (state, action) => {
        state.syncing = false;
        state.error = (action.payload as string | undefined) ?? 'Đồng bộ tồn kho thất bại.';
      });
  },
});

export default inventorySlice.reducer;
