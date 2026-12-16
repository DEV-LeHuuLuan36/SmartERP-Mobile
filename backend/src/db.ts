import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';

type SqliteStatement = {
  get: (...params: unknown[]) => unknown;
  all: (...params: unknown[]) => unknown[];
  run: (...params: unknown[]) => { lastInsertRowid: number | bigint; changes: number };
};

type SqliteDatabase = {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
};

const { DatabaseSync } = require('node:sqlite') as {
  DatabaseSync: new (filename: string) => SqliteDatabase;
};

const dataDirectory = path.resolve(process.cwd(), 'data');
fs.mkdirSync(dataDirectory, { recursive: true });

export const db = new DatabaseSync(path.join(dataDirectory, 'server.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

export const runTransaction = <T>(callback: () => T): T => {
  db.exec('BEGIN');
  try {
    const result = callback();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
};

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'USER',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sku TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity >= 0),
    unit TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS inventory_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL,
    sku TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('IN', 'OUT')),
    quantity INTEGER NOT NULL CHECK(quantity > 0),
    note TEXT NOT NULL DEFAULT '',
    photo_uri TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS checkins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL,
    user_name TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    distance_meters REAL NOT NULL,
    is_valid_location INTEGER NOT NULL CHECK(is_valid_location IN (0, 1)),
    photo_uri TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS device_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token TEXT NOT NULL UNIQUE,
    updated_at TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

const now = new Date().toISOString();
const admin = db.prepare('SELECT id FROM users WHERE username = ?').get('admin') as { id: number } | undefined;
if (!admin) {
  db.prepare(
    'INSERT INTO users (username, password_hash, name, role, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run('admin', bcrypt.hashSync('123456', 12), 'Quản trị viên', 'ADMIN', now);
}

const seedProducts = [
  ['VP-001', 'Giấy A4 Double A', 'Văn phòng phẩm', 120, 'ream'],
  ['VP-002', 'Bút bi xanh Thiên Long', 'Văn phòng phẩm', 350, 'cây'],
  ['VP-003', 'Sổ tay công việc', 'Văn phòng phẩm', 80, 'quyển'],
  ['KHO-001', 'Thùng carton 60x40', 'Vật tư kho', 45, 'thùng'],
  ['KHO-002', 'Băng keo trong 5cm', 'Vật tư kho', 150, 'cuộn'],
  ['KHO-003', 'Màng PE quấn hàng', 'Vật tư kho', 25, 'cuộn'],
  ['TB-001', 'Máy in laser văn phòng', 'Thiết bị văn phòng', 2, 'cái'],
  ['TB-002', 'Kệ hồ sơ 5 tầng', 'Thiết bị văn phòng', 18, 'cái'],
] as const;

const productCount = db.prepare('SELECT COUNT(*) AS count FROM products').get() as { count: number };
if (productCount.count === 0) {
  const insertProduct = db.prepare(
    'INSERT INTO products (sku, name, category, quantity, unit, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const seed = () => runTransaction(() => {
    for (const product of seedProducts) insertProduct.run(...product, now);
  });
  seed();
}
