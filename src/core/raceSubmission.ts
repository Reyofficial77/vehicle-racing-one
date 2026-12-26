import { MAPS } from './maps.ts';
import { VEHICLES } from './vehicles.ts';
import type { RaceMode } from './race.ts';
import { calculateReward, type RaceRewardInput } from './rewards.ts';

export interface RaceSubmission {
  raceId: string;
  mode: RaceMode;
  mapId: string;
  vehicleId: string;
  vehicleSkinId: string;
  laps: number;
  aiCount: number;
  difficulty: string;
  durationMs: number;
  bestLapMs: number | null;
  position: number;
  collisionCount: number;
  weather: string;
  weatherSeed: number;
}

export function validateRaceSubmission(value: unknown): { ok: true; value: RaceSubmission } | { ok: false; reason: string } {
  if (!value || typeof value !== 'object') return { ok: false, reason: 'INVALID_BODY' };
  const data = value as Record<string, unknown>;
  const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v);
  if (typeof data.raceId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.raceId)) return { ok: false, reason: 'INVALID_RACE_ID' };
  if (data.mode !== 'circuit' && data.mode !== 'time-trial') return { ok: false, reason: 'INVALID_MODE' };
  if (!MAPS.some((map) => map.id === data.mapId)) return { ok: false, reason: 'INVALID_MAP' };
  if (!Object.hasOwn(VEHICLES, String(data.vehicleId))) return { ok: false, reason: 'INVALID_VEHICLE' };
  if (typeof data.vehicleSkinId !== 'string' || !/^[a-z0-9-]{2,64}$/.test(data.vehicleSkinId)) return { ok: false, reason: 'INVALID_VEHICLE_SKIN' };
  if (!isInt(data.laps) || !(data.mode === 'circuit' ? [1, 3, 5, 10] : [1, 3, 5, 10]).includes(data.laps)) return { ok: false, reason: 'INVALID_LAPS' };
  if (!isInt(data.aiCount) || (data.mode === 'circuit' ? data.aiCount < 1 || data.aiCount > 11 : data.aiCount !== 0)) return { ok: false, reason: 'INVALID_AI_COUNT' };
  if (!['easy', 'normal', 'hard', 'expert'].includes(String(data.difficulty))) return { ok: false, reason: 'INVALID_DIFFICULTY' };
  if (!isInt(data.durationMs) || data.durationMs < 5000 || data.durationMs > 3_600_000) return { ok: false, reason: 'INVALID_DURATION' };
  if (data.bestLapMs !== null && (!isInt(data.bestLapMs) || data.bestLapMs < 5000 || data.bestLapMs > 900_000)) return { ok: false, reason: 'INVALID_BEST_LAP' };
  if (data.bestLapMs !== null && data.durationMs < data.bestLapMs * data.laps * 0.75) return { ok: false, reason: 'INCONSISTENT_RACE_TIME' };
  if (!isInt(data.position) || data.position < 1 || data.position > data.aiCount + 1) return { ok: false, reason: 'INVALID_POSITION' };
  if (!isInt(data.collisionCount) || data.collisionCount < 0 || data.collisionCount > 500) return { ok: false, reason: 'INVALID_COLLISION_COUNT' };
  if (!['clear', 'cloudy', 'rain', 'heavy-rain', 'fog', 'sandstorm'].includes(String(data.weather))) return { ok: false, reason: 'INVALID_WEATHER' };
  if (!isInt(data.weatherSeed) || data.weatherSeed < 0 || data.weatherSeed > 0xffffffff) return { ok: false, reason: 'INVALID_WEATHER_SEED' };
  if (data.mode === 'time-trial' && data.position !== 1) return { ok: false, reason: 'INVALID_TIME_TRIAL_POSITION' };
  return { ok: true, value: data as unknown as RaceSubmission };
}


export type RaceValidationLevel = 'client-report-sanity-only' | 'server-authoritative';

/** Only a result produced by trusted server simulation may mint XP or RC. */
export function rewardsForRaceValidation(level: RaceValidationLevel, input: RaceRewardInput) {
  if (level !== 'server-authoritative') return { xp: 0, rc: 0 };
  return calculateReward(input);
}

export function isLeaderboardEligible(level: RaceValidationLevel): boolean {
  return level === 'server-authoritative';
}
