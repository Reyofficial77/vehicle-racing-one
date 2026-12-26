import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isLeaderboardEligible, rewardsForRaceValidation, validateRaceSubmission } from '../../src/core/raceSubmission.js';
import { getVehicle } from '../../src/core/vehicles.js';
import { getPrisma } from '../../src/server/prisma.js';
import { getGuestPlayer, isPrismaUniqueError, rejectCrossOrigin, setPrivateNoStore } from '../../src/server/http.js';

const VALIDATION_LEVEL = 'client-report-sanity-only' as const;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  setPrivateNoStore(res);
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }
  if (rejectCrossOrigin(req, res)) return;

  try {
    const player = await getGuestPlayer(req);
    if (!player) return res.status(401).json({ error: 'GUEST_SESSION_REQUIRED' });
    const validation = validateRaceSubmission(req.body);
    if (!validation.ok) return res.status(400).json({ error: validation.reason });

    const race = validation.value;
    const db = getPrisma();
    const selectedVehicle = getVehicle(race.vehicleId);
    const selectedSkin = await db.vehicleSkin.findUnique({ where: { id: race.vehicleSkinId }, include: { vehicle: true } });
    const skinOwnership = await db.playerUnlock.findUnique({ where: { playerId_skinId: { playerId: player.id, skinId: race.vehicleSkinId } }, select: { id: true } });
    if (!selectedSkin || selectedSkin.vehicle.category.toLowerCase() !== selectedVehicle.category || !skinOwnership) {
      return res.status(403).json({ error: 'SKIN_NOT_OWNED_OR_CATEGORY_MISMATCH' });
    }
    const idempotencyKey = `race:${player.id}:${race.raceId}`;
    const rewards = rewardsForRaceValidation(VALIDATION_LEVEL, { position: race.position, bestLap: false, cleanRace: false, finished: true });
    const leaderboardEligible = isLeaderboardEligible(VALIDATION_LEVEL);
    const existing = await db.raceResult.findUnique({ where: { idempotencyKey } });
    if (existing) {
      const currentPlayer = await db.player.findUnique({
        where: { id: player.id },
        select: { racingCredits: true, xp: true, level: true },
      });
      return res.status(200).json({
        result: { id: existing.id, status: existing.status, bestLapMs: existing.bestLapMs },
        status: existing.status,
        rewards: { xp: existing.rewardXp, rc: existing.rewardRc },
        balance: currentPlayer?.racingCredits ?? player.racingCredits,
        level: currentPlayer?.level ?? player.level,
        duplicate: true,
        validationLevel: VALIDATION_LEVEL,
        leaderboardEligible,
      });
    }

    try {
      const result = await db.raceResult.create({
        data: {
          playerId: player.id,
          idempotencyKey,
          mode: race.mode === 'circuit' ? 'CIRCUIT' : 'TIME_TRIAL',
          status: 'PENDING',
          mapId: race.mapId,
          vehicleId: race.vehicleId,
          vehicleSkinId: race.vehicleSkinId,
          laps: race.laps,
          finishTimeMs: race.durationMs,
          bestLapMs: race.bestLapMs,
          position: race.position,
          aiCount: race.aiCount,
          difficulty: race.difficulty,
          weatherSeed: BigInt(race.weatherSeed),
          weather: race.weather,
          collisionCount: race.collisionCount,
          rewardXp: rewards.xp,
          rewardRc: rewards.rc,
          validation: {
            level: VALIDATION_LEVEL,
            passedBasicBounds: true,
            leaderboardEligible,
            rewardGranted: rewards.xp > 0 || rewards.rc > 0,
            reason: 'Client-reported race summaries are not proof of a fair race. Await server-authoritative simulation.',
          },
        },
      });

      return res.status(201).json({
        result: { id: result.id, status: result.status, bestLapMs: result.bestLapMs },
        status: result.status,
        rewards,
        balance: player.racingCredits,
        level: player.level,
        duplicate: false,
        personalBest: null,
        validationLevel: VALIDATION_LEVEL,
        leaderboardEligible,
        message: 'Race summary saved as pending. No XP or Racing Credits are awarded until server-authoritative validation is implemented.',
      });
    } catch (error) {
      if (isPrismaUniqueError(error)) {
        const duplicate = await db.raceResult.findUnique({ where: { idempotencyKey } });
        if (duplicate) {
          return res.status(200).json({
            result: { id: duplicate.id, status: duplicate.status, bestLapMs: duplicate.bestLapMs },
            status: duplicate.status,
            rewards: { xp: duplicate.rewardXp, rc: duplicate.rewardRc },
            balance: player.racingCredits,
            level: player.level,
            duplicate: true,
            validationLevel: VALIDATION_LEVEL,
            leaderboardEligible,
          });
        }
      }
      throw error;
    }
  } catch (error) {
    console.error('race_submit_error', error instanceof Error ? error.name : 'unknown');
    return res.status(503).json({ error: 'RACE_SAVE_UNAVAILABLE', message: 'Race results could not be saved right now.' });
  }
}
