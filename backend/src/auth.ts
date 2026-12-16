import type { NextFunction, Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';

export interface AuthenticatedRequest extends Request {
  user: { id: number; username: string; role: string };
}

const configuredSecret = process.env.JWT_SECRET?.trim();
if (process.env.NODE_ENV === 'production' && (!configuredSecret || configuredSecret.length < 32)) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters in production.');
}

// A process-local secret keeps local development usable without putting a secret in source.
const jwtSecret = configuredSecret && configuredSecret.length >= 32
  ? configuredSecret
  : randomBytes(32).toString('hex');

export const signToken = (user: { id: number; username: string; role: string }): string =>
  jwt.sign({ sub: user.id, username: user.username, role: user.role }, jwtSecret, { expiresIn: '8h' });

export const authMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const header = req.header('authorization');
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    res.status(401).json({ message: 'Thiếu Bearer token.' });
    return;
  }

  try {
    const payload = jwt.verify(token, jwtSecret);
    if (typeof payload === 'string' || typeof payload.sub !== 'string' && typeof payload.sub !== 'number') {
      res.status(401).json({ message: 'Token không hợp lệ.' });
      return;
    }
    (req as AuthenticatedRequest).user = {
      id: Number(payload.sub),
      username: String(payload.username ?? ''),
      role: String(payload.role ?? 'USER'),
    };
    next();
  } catch {
    res.status(401).json({ message: 'Token hết hạn hoặc không hợp lệ.' });
  }
};

export const getAuthenticatedUser = (req: Request): AuthenticatedRequest['user'] =>
  (req as AuthenticatedRequest).user;
