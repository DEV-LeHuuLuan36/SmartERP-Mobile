import 'dotenv/config';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';

import { authMiddleware, getAuthenticatedUser, signToken } from './auth';
import { db, runTransaction } from './db';
import { coordinate, optionalString, positiveInteger, stringValue } from './validation';

const app = express();
const port = Number(process.env.PORT ?? 3001);
const corsOrigin = process.env.CORS_ORIGIN ?? '*';

app.use(helmet());
app.use(cors({ origin: corsOrigin === '*' ? true : corsOrigin.split(',').map((item: string) => item.trim()) }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'smarterp-backend', timestamp: new Date().toISOString() });
});

app.post('/api/auth/login', (req, res) => {
  try {
    const username = stringValue(req.body?.username, 'Tên đăng nhập', 80);
    const password = stringValue(req.body?.password, 'Mật khẩu', 200);
    const user = db.prepare('SELECT * FROM users WHERE username = ? LIMIT 1').get(username) as
      | { id: number; username: string; password_hash: string; name: string; role: string }
      | undefined;
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      res.status(401).json({ message: 'Tên đăng nhập hoặc mật khẩu không đúng.' });
      return;
    }
    res.json({
      token: signToken(user),
      user: { id: String(user.id), username: user.username, name: user.name, role: user.role },
    });
  } catch (error) {
    res.status(400).json({ message: error instanceof Error ? error.message : 'Dữ liệu đăng nhập không hợp lệ.' });
  }
});

app.use('/api', authMiddleware);

app.get('/api/auth/me', (req, res) => {
  const current = getAuthenticatedUser(req);
  const user = db.prepare('SELECT id, username, name, role FROM users WHERE id = ?').get(current.id);
  if (!user) {
    res.status(404).json({ message: 'Không tìm thấy người dùng.' });
    return;
  }
  res.json({ user });
});

app.get('/api/products', (_req, res) => {
  const products = db.prepare('SELECT id, sku, name, category, quantity, unit, updated_at FROM products ORDER BY name COLLATE NOCASE').all();
  res.json({ items: products });
});

app.post('/api/inventory/sync', (req, res) => {
  try {
    const current = getAuthenticatedUser(req);
    const records = req.body?.records;
    if (!Array.isArray(records) || records.length > 100) throw new Error('Danh sách phiếu kho không hợp lệ.');
    const accepted: number[] = [];
    const duplicate: string[] = [];
    const sync = () => runTransaction(() => {
      for (const record of records) {
        const clientId = stringValue(record?.client_id, 'client_id', 120);
        const existing = db.prepare('SELECT id FROM inventory_logs WHERE client_id = ?').get(clientId) as { id: number } | undefined;
        if (existing) {
          duplicate.push(clientId);
          accepted.push(existing.id);
          continue;
        }
        const sku = stringValue(record?.sku, 'SKU', 80).toUpperCase();
        const type = record?.type === 'IN' || record?.type === 'OUT' ? record.type : null;
        if (!type) throw new Error('Loại phiếu kho không hợp lệ.');
        const quantity = positiveInteger(record?.quantity, 'Số lượng');
        const product = db.prepare('SELECT quantity FROM products WHERE sku = ?').get(sku) as { quantity: number } | undefined;
        if (!product) throw new Error(`Không tìm thấy SKU ${sku}.`);
        const nextQuantity = type === 'IN' ? product.quantity + quantity : product.quantity - quantity;
        if (nextQuantity < 0) throw new Error(`Không đủ tồn kho cho SKU ${sku}.`);
        const now = new Date().toISOString();
        db.prepare('UPDATE products SET quantity = ?, updated_at = ? WHERE sku = ?').run(nextQuantity, now, sku);
        const result = db.prepare(
          `INSERT INTO inventory_logs (client_id, user_id, sku, type, quantity, note, photo_uri, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(clientId, current.id, sku, type, quantity, optionalString(record?.note), optionalString(record?.photo_uri, 2000) || null, record?.created_at ?? now);
        accepted.push(Number(result.lastInsertRowid));
      }
    });
    sync();
    res.json({ ok: true, accepted, duplicate });
  } catch (error) {
    res.status(400).json({ message: error instanceof Error ? error.message : 'Không thể đồng bộ phiếu kho.' });
  }
});

app.post('/api/checkins/sync', (req, res) => {
  try {
    const current = getAuthenticatedUser(req);
    const records = req.body?.records;
    if (!Array.isArray(records) || records.length > 100) throw new Error('Danh sách check-in không hợp lệ.');
    const accepted: number[] = [];
    const sync = () => runTransaction(() => {
      for (const record of records) {
        const clientId = stringValue(record?.client_id, 'client_id', 120);
        const existing = db.prepare('SELECT id FROM checkins WHERE client_id = ?').get(clientId) as { id: number } | undefined;
        if (existing) {
          accepted.push(existing.id);
          continue;
        }
        const now = new Date().toISOString();
        const result = db.prepare(
          `INSERT INTO checkins
           (client_id, user_id, user_name, latitude, longitude, distance_meters, is_valid_location, photo_uri, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          clientId,
          current.id,
          stringValue(record?.user_name ?? current.username, 'user_name', 120),
          coordinate(record?.latitude, 'latitude'),
          coordinate(record?.longitude, 'longitude'),
          Number(record?.distance_meters) || 0,
          record?.is_valid_location ? 1 : 0,
          optionalString(record?.photo_uri, 2000) || null,
          record?.created_at ?? now,
        );
        accepted.push(Number(result.lastInsertRowid));
      }
    });
    sync();
    res.json({ ok: true, accepted });
  } catch (error) {
    res.status(400).json({ message: error instanceof Error ? error.message : 'Không thể đồng bộ check-in.' });
  }
});

app.get('/api/checkins', (req, res) => {
  const current = getAuthenticatedUser(req);
  const items = db.prepare(
    `SELECT id, user_name, latitude, longitude, distance_meters, is_valid_location,
            photo_uri, 'SYNCED' AS sync_status, created_at
     FROM checkins WHERE user_id = ? ORDER BY created_at DESC`,
  ).all(current.id);
  res.json({ items });
});

app.post('/api/devices/token', (req, res) => {
  try {
    const current = getAuthenticatedUser(req);
    const token = stringValue(req.body?.token, 'FCM token', 4096);
    db.prepare(
      `INSERT INTO device_tokens (user_id, token, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(token) DO UPDATE SET user_id = excluded.user_id, updated_at = excluded.updated_at`,
    ).run(current.id, token, new Date().toISOString());
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ message: error instanceof Error ? error.message : 'FCM token không hợp lệ.' });
  }
});

app.use((_req, res) => {
  res.status(404).json({ message: 'Endpoint không tồn tại.' });
});

app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(error);
  res.status(500).json({ message: 'Lỗi server không mong muốn.' });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`SmartERP backend listening on http://0.0.0.0:${port}`);
});
