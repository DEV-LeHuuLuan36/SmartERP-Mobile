import AsyncStorage from '@react-native-async-storage/async-storage';
import { create, isAxiosError } from 'axios';

import { API_BASE_URL, APP_CONFIG } from '../config/env';
import type { User } from '../types/erp';

const TOKEN_STORAGE_KEY = '@smarterp/token';

export const api = create({
  baseURL: API_BASE_URL,
  timeout: APP_CONFIG.requestTimeoutMs,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export interface LoginResponse {
  user: User;
  token: string;
}

export const loginApi = async (
  username: string,
  password: string,
): Promise<LoginResponse> => {
  const normalizedUsername = username.trim();

  try {
    const response = await api.post<LoginResponse>('/auth/login', {
      username: normalizedUsername,
      password,
    });
    return response.data;
  } catch (error) {
    const message =
      error && typeof error === 'object' && 'response' in error
        ? ((error as { response?: { data?: { message?: string } } }).response?.data?.message)
        : undefined;
    throw new Error(message ?? 'Không thể kết nối máy chủ. Vui lòng thử lại hoặc kiểm tra mạng.');
  }
};

export const syncRecordsApi = async <T extends object>(
  payload: T,
): Promise<{ ok: boolean; offline: boolean; data?: unknown; error?: string }> => {
  try {
    const type = (payload as { type?: string }).type;
    const endpoint = type === 'inventory' ? '/inventory/sync' : '/checkins/sync';
    const response = await api.post(endpoint, payload);
    return { ok: true, offline: false, data: response.data };
  } catch (error) {
    if (isAxiosError(error) && error.response) {
      return {
        ok: false,
        offline: false,
        data: error.response.data,
        error: error.response.data?.message,
      };
    }
    return { ok: false, offline: true };
  }
};

export const registerDeviceTokenApi = async (token: string): Promise<void> => {
  await api.post('/devices/token', { token });
};

export { TOKEN_STORAGE_KEY };
