import { createHash, randomBytes } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPrisma } from '../src/server/prisma.js';
import { getGuestPlayer, isPrismaUniqueError, rejectCrossOrigin, setGuestCookie, setPrivateNoStore } from '../src/server/http.js';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const serialize = (player: {
  guestId: string; username: string; level: number; xp: number; racingCredits: number; selectedSkinId: string | null;
  totalRaces: number; totalWins: number; multiplayerRR: number;
  settings?: { graphics: string; masterVolume: number; engineVolume: number; effectsVolume: number; musicVolume: number; soundEnabled: boolean; language: string; cameraDistance: number; cameraSensitivity: number } | null;
}) => ({
  guestId: player.guestId,
  username: player.username,
  level: player.level,
  xp: player.xp,
  racingCredits: player.racingCredits,
  selectedSkinId: player.selectedSkinId,
  totalRaces: player.totalRaces,
  totalWins: player.totalWins,
  multiplayerRR: player.multiplayerRR,
  settings: player.settings ? {
    graphics: player.settings.graphics,
    masterVolume: player.settings.masterVolume,
    engineVolume: player.settings.engineVolume,
    effectsVolume: player.settings.effectsVolume,
    musicVolume: player.settings.musicVolume,
    soundEnabled: player.settings.soundEnabled,
    language: player.settings.language,
    cameraDistance: player.settings.cameraDistance,
    cameraSensitivity: player.settings.cameraSensitivity,
  } : null,
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  setPrivateNoStore(res);
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'GET, POST, PATCH, OPTIONS');
    return res.status(204).end();
  }
  if (!['GET', 'POST', 'PATCH'].includes(req.method ?? '')) {
    res.setHeader('Allow', 'GET, POST, PATCH, OPTIONS');
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }
  if (rejectCrossOrigin(req, res)) return;

  try {
    const db = getPrisma();
    const player = await getGuestPlayer(req);

    if (req.method === 'GET') {
      if (!player) return res.status(401).json({ error: 'GUEST_SESSION_REQUIRED' });
      const profile = await db.player.findUnique({ where: { id: player.id }, include: { settings: true } });
      if (!profile) return res.status(401).json({ error: 'GUEST_SESSION_REQUIRED' });
      return res.status(200).json({ player: serialize(profile) });
    }

    if (req.method === 'POST') {
      if (player) {
        const profile = await db.player.findUnique({ where: { id: player.id }, include: { settings: true } });
        if (profile) return res.status(200).json({ player: serialize(profile), created: false });
      }

      const token = randomBytes(32).toString('base64url');
      try {
        const starterSkins = await db.vehicleSkin.findMany({ where: { tier: 5, unlockPrice: 0 }, select: { id: true } });
        const created = await db.player.create({
          data: {
            guestTokenHash: hashToken(token),
            username: 'Racer',
            settings: { create: {} },
            unlocks: { create: starterSkins.map((skin) => ({ skin: { connect: { id: skin.id } } })) },
          },
          include: { settings: true },
        });
        setGuestCookie(res, token);
        return res.status(201).json({ player: serialize(created), created: true });
      } catch (error) {
        if (!isPrismaUniqueError(error)) throw error;
        const existing = await db.player.findUnique({ where: { guestTokenHash: hashToken(token) }, include: { settings: true } });
        if (!existing) throw error;
        setGuestCookie(res, token);
        return res.status(200).json({ player: serialize(existing), created: false });
      }
    }

    if (!player) return res.status(401).json({ error: 'GUEST_SESSION_REQUIRED' });
    const body = req.body && typeof req.body === 'object' ? req.body as Record<string, unknown> : {};
    const data: { username?: string; selectedSkinId?: string; settings?: { graphics?: string; soundEnabled?: boolean; masterVolume?: number; engineVolume?: number; effectsVolume?: number; musicVolume?: number; language?: string; cameraDistance?: number; cameraSensitivity?: number } } = {};

    if (body.username !== undefined) {
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      if (username.length < 2 || username.length > 18 || /[\u0000-\u001f<>]/.test(username)) {
        return res.status(400).json({ error: 'INVALID_USERNAME', message: 'Username must contain 2–18 safe characters.' });
      }
      data.username = username;
    }

    if (body.selectedSkinId !== undefined) {
      if (typeof body.selectedSkinId !== 'string' || !/^[a-z0-9-]{2,64}$/.test(body.selectedSkinId)) return res.status(400).json({ error: 'INVALID_SELECTED_SKIN' });
      const [skin, owned] = await Promise.all([
        db.vehicleSkin.findUnique({ where: { id: body.selectedSkinId }, select: { id: true } }),
        db.playerUnlock.findUnique({ where: { playerId_skinId: { playerId: player.id, skinId: body.selectedSkinId } }, select: { id: true } }),
      ]);
      if (!skin || !owned) return res.status(403).json({ error: 'SKIN_NOT_OWNED' });
      data.selectedSkinId = body.selectedSkinId;
    }

    if (body.settings !== undefined) {
      if (!body.settings || typeof body.settings !== 'object' || Array.isArray(body.settings)) return res.status(400).json({ error: 'INVALID_SETTINGS' });
      const input = body.settings as Record<string, unknown>;
      const settings: NonNullable<typeof data.settings> = {};
      if (input.graphics !== undefined) {
        if (!['low', 'medium', 'high'].includes(String(input.graphics))) return res.status(400).json({ error: 'INVALID_GRAPHICS' });
        settings.graphics = String(input.graphics);
      }
      if (input.soundEnabled !== undefined) {
        if (typeof input.soundEnabled !== 'boolean') return res.status(400).json({ error: 'INVALID_SOUND_SETTING' });
        settings.soundEnabled = input.soundEnabled;
      }
      for (const key of ['masterVolume', 'engineVolume', 'effectsVolume', 'musicVolume'] as const) {
        const value = input[key];
        if (value === undefined) continue;
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) return res.status(400).json({ error: `INVALID_${key.toUpperCase()}` });
        settings[key] = value;
      }
      if (input.language !== undefined) {
        if (typeof input.language !== 'string' || !/^[a-z]{2}(-[A-Z]{2})?$/.test(input.language)) return res.status(400).json({ error: 'INVALID_LANGUAGE' });
        settings.language = input.language;
      }
      if (input.cameraDistance !== undefined) {
        if (typeof input.cameraDistance !== 'number' || input.cameraDistance < 3 || input.cameraDistance > 15) return res.status(400).json({ error: 'INVALID_CAMERA_DISTANCE' });
        settings.cameraDistance = input.cameraDistance;
      }
      if (input.cameraSensitivity !== undefined) {
        if (typeof input.cameraSensitivity !== 'number' || input.cameraSensitivity < 0.25 || input.cameraSensitivity > 3) return res.status(400).json({ error: 'INVALID_CAMERA_SENSITIVITY' });
        settings.cameraSensitivity = input.cameraSensitivity;
      }
      data.settings = settings;
    }

    const updated = await db.player.update({
      where: { id: player.id },
      data: {
        ...(data.username ? { username: data.username } : {}),
        ...(data.selectedSkinId ? { selectedSkinId: data.selectedSkinId } : {}),
        ...(data.settings ? { settings: { upsert: { create: data.settings, update: data.settings } } } : {}),
      },
      include: { settings: true },
    });
    return res.status(200).json({ player: serialize(updated) });
  } catch (error) {
    console.error('guest_api_error', error instanceof Error ? error.name : 'unknown');
    return res.status(503).json({ error: 'GUEST_SERVICE_UNAVAILABLE', message: 'Guest profile storage is temporarily unavailable.' });
  }
}
