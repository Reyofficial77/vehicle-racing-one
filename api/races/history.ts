import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPrisma } from '../../src/server/prisma.js';
import { getGuestPlayer, rejectCrossOrigin, setPrivateNoStore } from '../../src/server/http.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  setPrivateNoStore(res);
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }
  if (rejectCrossOrigin(req, res)) return;

  try {
    const player = await getGuestPlayer(req);
    if (!player) return res.status(401).json({ error: 'GUEST_SESSION_REQUIRED' });
    const takeParam = Number(req.query.limit ?? 12);
    const take = Number.isFinite(takeParam) ? Math.max(1, Math.min(20, Math.floor(takeParam))) : 12;
    const records = await getPrisma().raceResult.findMany({
      where: { playerId: player.id },
      orderBy: { createdAt: 'desc' },
      take,
      select: {
        id: true, mode: true, status: true, mapId: true, vehicleId: true, laps: true,
        vehicleSkinId: true, finishTimeMs: true, bestLapMs: true, position: true, rewardXp: true, rewardRc: true, createdAt: true,
      },
    });
    return res.status(200).json({ races: records.map((record) => ({
      ...record,
      createdAt: record.createdAt.toISOString(),
    })) });
  } catch (error) {
    console.error('race_history_error', error instanceof Error ? error.name : 'unknown');
    return res.status(503).json({ error: 'RACE_HISTORY_UNAVAILABLE' });
  }
}
