import { createHash } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPrisma } from './prisma.js';

const DEV_COOKIE = 'vr1_guest';
const PROD_COOKIE = '__Host-vr1_guest';

export function rejectCrossOrigin(req: VercelRequest, res: VercelResponse): boolean {
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] ?? req.headers.host;
  if (typeof origin !== 'string' || typeof host !== 'string') return false;
  try {
    if (new URL(origin).host.toLowerCase() !== host.toLowerCase()) {
      res.status(403).json({ error: 'ORIGIN_NOT_ALLOWED' });
      return true;
    }
  } catch {
    res.status(403).json({ error: 'INVALID_ORIGIN' });
    return true;
  }
  return false;
}

function readCookie(header: string | undefined, name: string): string | undefined {
  const prefix = `${name}=`;
  const value = header?.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix))?.slice(prefix.length);
  if (!value) return undefined;
  try { return decodeURIComponent(value); } catch { return undefined; }
}

export function getGuestToken(req: VercelRequest): string | undefined {
  return readCookie(req.headers.cookie, process.env.VERCEL === '1' ? PROD_COOKIE : DEV_COOKIE)
    ?? readCookie(req.headers.cookie, DEV_COOKIE);
}

export function setGuestCookie(res: VercelResponse, token: string): void {
  const production = process.env.VERCEL === '1';
  const name = production ? PROD_COOKIE : DEV_COOKIE;
  const flags = production ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${name}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000${flags}`);
}

export async function getGuestPlayer(req: VercelRequest) {
  const token = getGuestToken(req);
  if (!token) return null;
  const guestTokenHash = createHash('sha256').update(token).digest('hex');
  return getPrisma().player.findUnique({ where: { guestTokenHash } });
}

export function setPrivateNoStore(res: VercelResponse): void {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Vary', 'Cookie');
}

export function isPrismaUniqueError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === 'P2002';
}
