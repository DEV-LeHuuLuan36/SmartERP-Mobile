export interface User {
  id: string;
  username: string;
  name: string;
  role: string;
}

export interface Product {
  id?: number;
  sku: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  updated_at: string;
}

export type InventoryTransactionType = 'IN' | 'OUT';
export type SyncStatus = 'PENDING' | 'SYNCED';

export interface InventoryLog {
  id?: number;
  client_id?: string;
  sku: string;
  type: InventoryTransactionType;
  quantity: number;
  note: string;
  photo_uri?: string | null;
  sync_status: SyncStatus;
  created_at: string;
}

export interface CheckInRecord {
  id?: number;
  client_id?: string;
  user_name: string;
  latitude: number;
  longitude: number;
  distance_meters: number;
  is_valid_location: boolean;
  photo_uri?: string | null;
  sync_status: SyncStatus;
  created_at: string;
}

export interface AppNotification {
  id?: number;
  title: string;
  body: string;
  data_json?: string | null;
  message_id?: string | null;
  sent_time?: number | null;
  is_read: boolean;
  received_at: string;
}

export interface InventorySlipInput {
  sku: string;
  type: InventoryTransactionType;
  quantity: number;
  note: string;
  photoUri?: string | null;
}

export interface CheckInInput {
  userName: string;
  latitude: number;
  longitude: number;
  distanceMeters: number;
  isValidLocation: boolean;
  photoUri?: string | null;
}
