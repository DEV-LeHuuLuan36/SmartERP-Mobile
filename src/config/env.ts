export const API_BASE_URL =
  typeof process !== 'undefined' && process.env.EXPO_PUBLIC_API_BASE_URL
    ? process.env.EXPO_PUBLIC_API_BASE_URL
    : 'http://10.0.2.2:3001/api';

export const WAREHOUSE_LOCATION = {
  latitude: 10.8065,
  longitude: 106.6285,
  validRadiusMeters: 500,
  label: 'Kho SmartERP TP. Hồ Chí Minh',
} as const;

export const APP_CONFIG = {
  name: 'SmartERP Mobile',
  databaseName: 'smarterp.db',
  requestTimeoutMs: 10_000,
} as const;
