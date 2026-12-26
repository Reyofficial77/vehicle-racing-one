import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPrisma } from '../src/server/prisma.js';
import { getGuestPlayer, isPrismaUniqueError, rejectCrossOrigin, setPrivateNoStore } from '../src/server/http.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  setPrivateNoStore(res);
  if (!['GET', 'POST'].includes(req.method ?? '')) {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }
  if (rejectCrossOrigin(req, res)) return;
  try {
    const player = await getGuestPlayer(req);
    if (!player) return res.status(401).json({ error: 'GUEST_SESSION_REQUIRED' });
    const db = getPrisma();

    if (req.method === 'GET') {
      const [skins, owned] = await Promise.all([
        db.vehicleSkin.findMany({ include: { vehicle: true }, orderBy: [{ vehicleId: 'asc' }, { tier: 'desc' }] }),
        db.playerUnlock.findMany({ where: { playerId: player.id }, select: { skinId: true } }),
      ]);
      const ownedIds = new Set(owned.map((item) => item.skinId));
      return res.status(200).json({
        balance: player.racingCredits,
        skins: skins.map((skin) => ({
          id: skin.id, name: skin.displayName, category: skin.vehicle.category.toLowerCase(), vehicleId: skin.vehicleId,
          tier: skin.tier, price: skin.unlockPrice, cosmeticOnly: skin.cosmeticOnly, owned: ownedIds.has(skin.id),
        })),
      });
    }

    const skinId = typeof req.body?.skinId === 'string' ? req.body.skinId : '';
    if (!/^[a-z0-9-]{2,64}$/.test(skinId)) return res.status(400).json({ error: 'INVALID_SKIN_ID' });
    const skin = await db.vehicleSkin.findUnique({ where: { id: skinId } });
    if (!skin) return res.status(404).json({ error: 'SKIN_NOT_FOUND' });
    if (await db.playerUnlock.findUnique({ where: { playerId_skinId: { playerId: player.id, skinId } } })) return res.status(200).json({ owned: true, alreadyOwned: true });

    try {
      const result = await db.$transaction(async (tx) => {
        const debit = await tx.player.updateMany({ where: { id: player.id, racingCredits: { gte: skin.unlockPrice } }, data: { racingCredits: { decrement: skin.unlockPrice } } });
        if (debit.count !== 1) throw new Error('INSUFFICIENT_CREDITS');
        const updatedPlayer = await tx.player.findUniqueOrThrow({ where: { id: player.id }, select: { racingCredits: true } });
        const unlock = await tx.playerUnlock.create({ data: { playerId: player.id, skinId } });
        await tx.rcLedger.create({
          data: {
            playerId: player.id, type: 'VEHICLE_UNLOCK', amount: -skin.unlockPrice,
            balanceAfter: updatedPlayer.racingCredits, referenceId: unlock.id,
            idempotencyKey: `unlock:${player.id}:${skinId}`, metadata: { skinId },
          },
        });
        return { balance: updatedPlayer.racingCredits, skinId };
      });
      return res.status(201).json({ owned: true, ...result });
    } catch (error) {
      if (error instanceof Error && error.message === 'INSUFFICIENT_CREDITS') return res.status(409).json({ error: 'INSUFFICIENT_CREDITS' });
      if (isPrismaUniqueError(error)) return res.status(200).json({ owned: true, alreadyOwned: true });
      throw error;
    }
  } catch (error) {
    console.error('garage_api_error', error instanceof Error ? error.name : 'unknown');
    return res.status(503).json({ error: 'GARAGE_SERVICE_UNAVAILABLE' });
  }
}
