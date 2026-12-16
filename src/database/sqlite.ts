import * as SQLite from 'expo-sqlite';

import { APP_CONFIG } from '../config/env';
import type {
  AppNotification,
  CheckInInput,
  CheckInRecord,
  InventoryLog,
  InventorySlipInput,
  Product,
} from '../types/erp';

interface ProductRow extends Product {
  id: number;
}

interface InventoryLogRow extends Omit<InventoryLog, 'id'> {
  id: number;
}

interface CheckInRow extends Omit<CheckInRecord, 'id' | 'is_valid_location'> {
  id: number;
  is_valid_location: number;
}

interface NotificationRow extends Omit<AppNotification, 'id' | 'is_read'> {
  id: number;
  is_read: number;
}

const seedProducts: Omit<Product, 'id' | 'updated_at'>[] = [
  { sku: 'VP-001', name: 'Giấy A4 Double A', category: 'Văn phòng phẩm', quantity: 120, unit: 'ream' },
  { sku: 'VP-002', name: 'Bút bi xanh Thiên Long', category: 'Văn phòng phẩm', quantity: 350, unit: 'cây' },
  { sku: 'VP-003', name: 'Mực in HP 76A', category: 'Thiết bị văn phòng', quantity: 24, unit: 'hộp' },
  { sku: 'KHO-001', name: 'Thùng carton 60x40', category: 'Vật tư kho', quantity: 80, unit: 'thùng' },
  { sku: 'KHO-002', name: 'Băng keo trong 5cm', category: 'Vật tư kho', quantity: 150, unit: 'cuộn' },
  { sku: 'KHO-003', name: 'Màng PE quấn pallet', category: 'Vật tư kho', quantity: 36, unit: 'cuộn' },
  { sku: 'TB-001', name: 'Máy quét mã vạch', category: 'Thiết bị văn phòng', quantity: 12, unit: 'cái' },
  { sku: 'TB-002', name: 'Kệ hồ sơ 5 tầng', category: 'Thiết bị văn phòng', quantity: 18, unit: 'cái' },
];

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

const getDatabase = async (): Promise<SQLite.SQLiteDatabase> => {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync(APP_CONFIG.databaseName);
  }

  return databasePromise;
};

const mapProduct = (row: ProductRow): Product => row;

const mapInventoryLog = (row: InventoryLogRow): InventoryLog => ({
  ...row,
  client_id: row.client_id ?? `inventory-local-${row.id}`,
});

const mapCheckIn = (row: CheckInRow): CheckInRecord => ({
  ...row,
  client_id: row.client_id ?? `checkin-local-${row.id}`,
  is_valid_location: Boolean(row.is_valid_location),
});

const mapNotification = (row: NotificationRow): AppNotification => ({
  ...row,
  is_read: Boolean(row.is_read),
});

export const initDatabase = async (): Promise<void> => {
  const db = await getDatabase();

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 0,
      unit TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS inventory_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id TEXT,
      sku TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('IN', 'OUT')),
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      note TEXT NOT NULL DEFAULT '',
      photo_uri TEXT,
      sync_status TEXT NOT NULL CHECK(sync_status IN ('PENDING', 'SYNCED')) DEFAULT 'PENDING',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS checkins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id TEXT,
      user_name TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      distance_meters REAL NOT NULL,
      is_valid_location INTEGER NOT NULL DEFAULT 0,
      photo_uri TEXT,
      sync_status TEXT NOT NULL CHECK(sync_status IN ('PENDING', 'SYNCED')) DEFAULT 'PENDING',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      data_json TEXT,
      message_id TEXT,
      sent_time INTEGER,
      is_read INTEGER NOT NULL DEFAULT 0,
      received_at TEXT NOT NULL
    );
  `);
  try {
    await db.execAsync('ALTER TABLE inventory_logs ADD COLUMN client_id TEXT;');
  } catch {
    // Existing installations already have the migration column.
  }
  try {
    await db.execAsync('ALTER TABLE checkins ADD COLUMN client_id TEXT;');
  } catch {
    // Existing installations already have the migration column.
  }
  try {
    await db.execAsync('ALTER TABLE notifications ADD COLUMN message_id TEXT;');
  } catch {
    // Existing installations already have the migration column.
  }
  try {
    await db.execAsync('ALTER TABLE notifications ADD COLUMN sent_time INTEGER;');
  } catch {
    // Existing installations already have the migration column.
  }
  await db.execAsync(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_message_id ON notifications(message_id) WHERE message_id IS NOT NULL;',
  );

  const countRow = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM products',
  );

  if (!countRow?.count) {
    const now = new Date().toISOString();
    await db.withTransactionAsync(async () => {
      for (const product of seedProducts) {
        await db.runAsync(
          `INSERT INTO products (sku, name, category, quantity, unit, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [product.sku, product.name, product.category, product.quantity, product.unit, now],
        );
      }
    });
  }
};

export const getProducts = async (search = ''): Promise<Product[]> => {
  await initDatabase();
  const db = await getDatabase();
  const normalizedSearch = search.trim();
  const rows = normalizedSearch
    ? await db.getAllAsync<ProductRow>(
        `SELECT * FROM products
         WHERE sku LIKE ? OR name LIKE ?
         ORDER BY name COLLATE NOCASE ASC`,
        [`%${normalizedSearch}%`, `%${normalizedSearch}%`],
      )
    : await db.getAllAsync<ProductRow>('SELECT * FROM products ORDER BY name COLLATE NOCASE ASC');

  return rows.map(mapProduct);
};

export const upsertInventoryTransaction = async (
  input: InventorySlipInput,
): Promise<InventoryLog> => {
  await initDatabase();
  const db = await getDatabase();
  const sku = input.sku.trim().toUpperCase();
  const quantity = Math.floor(input.quantity);
  const note = input.note.trim();
  const now = new Date().toISOString();
  const clientId = `inventory-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  if (!sku) {
    throw new Error('SKU không được để trống.');
  }
  if (!Number.isInteger(input.quantity) || quantity <= 0) {
    throw new Error('Số lượng phải là số nguyên lớn hơn 0.');
  }

  let insertedLog: InventoryLog | null = null;

  await db.withTransactionAsync(async () => {
    const product = await db.getFirstAsync<ProductRow>(
      'SELECT * FROM products WHERE sku = ? LIMIT 1',
      [sku],
    );

    if (!product) {
      throw new Error('Không tìm thấy SKU trong kho.');
    }

    const nextQuantity =
      input.type === 'IN' ? product.quantity + quantity : product.quantity - quantity;

    if (nextQuantity < 0) {
      throw new Error('Số lượng xuất vượt quá tồn kho hiện tại.');
    }

    await db.runAsync(
      'UPDATE products SET quantity = ?, updated_at = ? WHERE sku = ?',
      [nextQuantity, now, sku],
    );

    const result = await db.runAsync(
      `INSERT INTO inventory_logs
        (client_id, sku, type, quantity, note, photo_uri, sync_status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [clientId, sku, input.type, quantity, note, input.photoUri ?? null, 'PENDING', now],
    );

    insertedLog = {
      id: result.lastInsertRowId,
      client_id: clientId,
      sku,
      type: input.type,
      quantity,
      note,
      photo_uri: input.photoUri ?? null,
      sync_status: 'PENDING',
      created_at: now,
    };
  });

  if (!insertedLog) {
    throw new Error('Không thể tạo phiếu kho.');
  }

  return insertedLog;
};

export const getRecentLogs = async (limit = 20): Promise<InventoryLog[]> => {
  await initDatabase();
  const db = await getDatabase();
  const rows = await db.getAllAsync<InventoryLogRow>(
    'SELECT * FROM inventory_logs ORDER BY created_at DESC LIMIT ?',
    [Math.max(1, Math.floor(limit))],
  );

  return rows.map(mapInventoryLog);
};

export const getPendingLogs = async (): Promise<InventoryLog[]> => {
  await initDatabase();
  const db = await getDatabase();
  const rows = await db.getAllAsync<InventoryLogRow>(
    'SELECT * FROM inventory_logs WHERE sync_status = ? ORDER BY created_at ASC',
    ['PENDING'],
  );

  return rows.map(mapInventoryLog);
};

export const markLogsSynced = async (ids: number[]): Promise<void> => {
  if (!ids.length) {
    return;
  }

  await initDatabase();
  const db = await getDatabase();
  const placeholders = ids.map(() => '?').join(', ');
  await db.runAsync(
    `UPDATE inventory_logs SET sync_status = ? WHERE id IN (${placeholders})`,
    ['SYNCED', ...ids],
  );
};

export const insertCheckIn = async (input: CheckInInput): Promise<CheckInRecord> => {
  await initDatabase();
  const db = await getDatabase();
  const now = new Date().toISOString();
  const clientId = `checkin-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const result = await db.runAsync(
    `INSERT INTO checkins
      (client_id, user_name, latitude, longitude, distance_meters, is_valid_location, photo_uri, sync_status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      clientId,
      input.userName.trim(),
      input.latitude,
      input.longitude,
      input.distanceMeters,
      input.isValidLocation ? 1 : 0,
      input.photoUri ?? null,
      'PENDING',
      now,
    ],
  );

  return {
    id: result.lastInsertRowId,
    client_id: clientId,
    user_name: input.userName.trim(),
    latitude: input.latitude,
    longitude: input.longitude,
    distance_meters: input.distanceMeters,
    is_valid_location: input.isValidLocation,
    photo_uri: input.photoUri ?? null,
    sync_status: 'PENDING',
    created_at: now,
  };
};

export const getCheckIns = async (): Promise<CheckInRecord[]> => {
  await initDatabase();
  const db = await getDatabase();
  const rows = await db.getAllAsync<CheckInRow>(
    'SELECT * FROM checkins ORDER BY created_at DESC',
  );

  return rows.map(mapCheckIn);
};

export const getPendingCheckIns = async (): Promise<CheckInRecord[]> => {
  await initDatabase();
  const db = await getDatabase();
  const rows = await db.getAllAsync<CheckInRow>(
    'SELECT * FROM checkins WHERE sync_status = ? ORDER BY created_at ASC',
    ['PENDING'],
  );

  return rows.map(mapCheckIn);
};

export const markCheckInsSynced = async (ids: number[]): Promise<void> => {
  if (!ids.length) {
    return;
  }

  await initDatabase();
  const db = await getDatabase();
  const placeholders = ids.map(() => '?').join(', ');
  await db.runAsync(
    `UPDATE checkins SET sync_status = ? WHERE id IN (${placeholders})`,
    ['SYNCED', ...ids],
  );
};

export const saveNotification = async (
  notification: Omit<AppNotification, 'id'>,
): Promise<AppNotification> => {
  await initDatabase();
  const db = await getDatabase();
  if (notification.message_id) {
    const existing = await db.getFirstAsync<NotificationRow>(
      'SELECT * FROM notifications WHERE message_id = ? LIMIT 1',
      [notification.message_id],
    );
    if (existing) {
      return mapNotification(existing);
    }
  }

  const result = await db.runAsync(
    `INSERT INTO notifications
      (title, body, data_json, message_id, sent_time, is_read, received_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      notification.title.trim(),
      notification.body.trim(),
      notification.data_json ?? null,
      notification.message_id ?? null,
      notification.sent_time ?? null,
      notification.is_read ? 1 : 0,
      notification.received_at,
    ],
  );

  return { ...notification, id: result.lastInsertRowId };
};

export const getNotificationByMessageId = async (
  messageId: string,
): Promise<AppNotification | null> => {
  await initDatabase();
  const db = await getDatabase();
  const row = await db.getFirstAsync<NotificationRow>(
    'SELECT * FROM notifications WHERE message_id = ? LIMIT 1',
    [messageId],
  );

  return row ? mapNotification(row) : null;
};

export const getNotifications = async (): Promise<AppNotification[]> => {
  await initDatabase();
  const db = await getDatabase();
  const rows = await db.getAllAsync<NotificationRow>(
    'SELECT * FROM notifications ORDER BY received_at DESC',
  );

  return rows.map(mapNotification);
};

export const markAllNotificationsRead = async (): Promise<void> => {
  await initDatabase();
  const db = await getDatabase();
  await db.runAsync('UPDATE notifications SET is_read = ? WHERE is_read = ?', [1, 0]);
};

export const markNotificationRead = async (id: number): Promise<void> => {
  await initDatabase();
  const db = await getDatabase();
  await db.runAsync('UPDATE notifications SET is_read = ? WHERE id = ?', [1, id]);
};
