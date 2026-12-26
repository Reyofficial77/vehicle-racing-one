import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPrisma } from '../src/server/prisma.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ status: 'method_not_allowed' });
  }
  try {
    await getPrisma().$queryRaw`SELECT 1`;
    return res.status(200).json({ status: 'ok', database: 'neon-postgresql', version: '0.2.0' });
  } catch (error) {
    console.error('health_database_error', error instanceof Error ? error.name : 'unknown');
    return res.status(503).json({ status: 'degraded', database: 'unavailable' });
  }
}
