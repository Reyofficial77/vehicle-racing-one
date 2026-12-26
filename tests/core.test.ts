import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLE_LIST, validateVehicleConfig, getVehicle, applyDurability, steeringYawRate } from '../src/core/vehicles.ts';
import { createRaceProgress, startRace, passCheckpoint, raceElapsed } from '../src/core/race.ts';
import { updateNitro } from '../src/core/nitro.ts';
import { createWeatherSequence, weatherGrip, timeOfDay } from '../src/core/weather.ts';
import { calculateReward } from '../src/core/rewards.ts';
import { MAPS } from '../src/core/maps.ts';
import { DEFAULT_SKIN_BY_VEHICLE, SKIN_LOOKS, getSkinColor, getSkinLook } from '../src/core/skins.ts';

test('all starter vehicle configs are valid and have category-correct wheels', () => {
  assert.equal(VEHICLE_LIST.length, 3);
  for (const vehicle of VEHICLE_LIST) assert.deepEqual(validateVehicleConfig(vehicle), []);
  assert.equal(getVehicle('supra-bapak').wheelCount, 2);
  assert.equal(getVehicle('aseli').wheelCount, 4);
  assert.equal(getVehicle('bajaj-sultan').wheelCount, 3);
  assert.notEqual(getVehicle('supra-bapak').steering, getVehicle('aseli').steering);
  assert.notEqual(getVehicle('aseli').mass, getVehicle('bajaj-sultan').mass);
});

test('zero durability keeps a vehicle moving but severely reduces performance', () => {
  const base = getVehicle('aseli');
  const broken = applyDurability(base, 0);
  assert.equal(broken.factor, 0.28);
  assert.ok(broken.maxSpeed > 0 && broken.maxSpeed < base.maxSpeed);
  assert.ok(broken.acceleration > 0 && broken.acceleration < base.acceleration);
});

test('nitro drains while active and recharges when released', () => {
  let used = { energy: 100, active: false };
  for (let i = 0; i < 4; i++) used = updateNitro(used, true, 0.25);
  assert.equal(used.energy, 65);
  assert.equal(used.active, true);
  let refilled = used;
  for (let i = 0; i < 4; i++) refilled = updateNitro(refilled, false, 0.25);
  assert.equal(refilled.energy, 75);
  assert.equal(refilled.active, false);
  assert.equal(updateNitro({ energy: 2, active: false }, true, 0.25).energy, 0);
});

test('checkpoint progression rejects out-of-order checkpoints and finishes after configured laps', () => {
  let progress = startRace(createRaceProgress('circuit', 1), 1000);
  progress = passCheckpoint(progress, 2, 4, 2000);
  assert.equal(progress.checkpointsPassed, 0);
  progress = passCheckpoint(progress, 0, 4, 2100);
  progress = passCheckpoint(progress, 1, 4, 2200);
  progress = passCheckpoint(progress, 2, 4, 2300);
  progress = passCheckpoint(progress, 3, 4, 2400);
  progress = passCheckpoint(progress, 0, 4, 3000);
  assert.equal(progress.phase, 'finished');
  assert.equal(progress.lap, 2);
  assert.equal(raceElapsed(progress, 5000), 2);
});

test('weather sequence is deterministic and all supported states can be selected', () => {
  assert.deepEqual(createWeatherSequence(42), createWeatherSequence(42));
  assert.equal(new Set(createWeatherSequence(7, 600)).size, 6);
  assert.ok(weatherGrip('heavy-rain', 'wet-asphalt') < weatherGrip('clear', 'asphalt'));
  assert.equal(timeOfDay(0, 100), 'morning');
  assert.equal(timeOfDay(35, 100), 'day');
  assert.equal(timeOfDay(65, 100), 'sunset');
  assert.equal(timeOfDay(90, 100), 'night');
});

test('reward draft follows PRD baseline', () => {
  assert.deepEqual(calculateReward({ position: 1, bestLap: true, cleanRace: true, finished: true }), { xp: 275, rc: 675 });
  assert.deepEqual(calculateReward({ position: 4, bestLap: false, cleanRace: false, finished: true }), { xp: 100, rc: 200 });
});

test('all four starter maps have unique identities and environment surfaces', () => {
  assert.deepEqual(MAPS.map((map) => map.id), ['desert', 'cliff', 'forest', 'city']);
  assert.equal(new Set(MAPS.map((map) => map.surface)).size, 4);
});
import { levelFromTotalXp } from '../src/core/progression.ts';
import { isLeaderboardEligible, rewardsForRaceValidation, validateRaceSubmission } from '../src/core/raceSubmission.ts';

test('progression level thresholds are cumulative and capped', () => {
  assert.equal(levelFromTotalXp(0), 1);
  assert.equal(levelFromTotalXp(499), 1);
  assert.equal(levelFromTotalXp(500), 2);
  assert.equal(levelFromTotalXp(1500), 3);
  assert.equal(levelFromTotalXp(2_475_000), 100);
});

test('race submission accepts sane circuit and time trial summaries', () => {
  const base = {
    raceId: 'a8e4a8d4-1f84-4c96-8e4b-92a1d8fb7b01', mode: 'circuit', mapId: 'desert', vehicleId: 'aseli', vehicleSkinId: 'aseli',
    laps: 3, aiCount: 7, difficulty: 'normal', durationMs: 180000, bestLapMs: 58000,
    position: 2, collisionCount: 1, weather: 'rain', weatherSeed: 1234,
  };
  assert.equal(validateRaceSubmission(base).ok, true);
  assert.equal(validateRaceSubmission({ ...base, position: 9 }).ok, false);
  assert.equal(validateRaceSubmission({ ...base, durationMs: 5000 }).ok, false);
  assert.equal(validateRaceSubmission({ ...base, mapId: 'moon' }).ok, false);
  assert.equal(validateRaceSubmission({ ...base, vehicleSkinId: '../aseli' }).ok, false);
  assert.equal(validateRaceSubmission({ ...base, mode: 'time-trial', aiCount: 0, position: 1 }).ok, true);
});


test('client-reported race summaries cannot mint XP, RC, or leaderboard entries', () => {
  const untrusted = rewardsForRaceValidation('client-report-sanity-only', { position: 1, bestLap: true, cleanRace: true, finished: true });
  assert.deepEqual(untrusted, { xp: 0, rc: 0 });
  assert.equal(isLeaderboardEligible('client-report-sanity-only'), false);
});

test('server-authoritative race validation unlocks the PRD reward calculation', () => {
  const trusted = rewardsForRaceValidation('server-authoritative', { position: 1, bestLap: true, cleanRace: false, finished: true });
  assert.deepEqual(trusted, { xp: 225, rc: 575 });
  assert.equal(isLeaderboardEligible('server-authoritative'), true);
});


test('vehicle classes have distinct, speed-sensitive and handbrake-assisted steering', () => {
  const bike = getVehicle('supra-bapak'); const car = getVehicle('aseli'); const bajaj = getVehicle('bajaj-sultan');
  const bikeRate = Math.abs(steeringYawRate(bike, 1, 25));
  const carRate = Math.abs(steeringYawRate(car, 1, 25));
  const bajajRate = Math.abs(steeringYawRate(bajaj, 1, 25));
  assert.ok(bikeRate > carRate && carRate > bajajRate);
  assert.ok(Math.abs(steeringYawRate(car, 1, 0)) < 1e-9);
  assert.ok(Math.abs(steeringYawRate(car, 1, 25, true)) > carRate);
});


test('all 15 skin looks map to the correct vehicle category and keep base physics identity', () => {
  assert.equal(Object.keys(SKIN_LOOKS).length, 15);
  assert.equal(DEFAULT_SKIN_BY_VEHICLE['supra-bapak'], 'supra-bapak');
  assert.equal(DEFAULT_SKIN_BY_VEHICLE.aseli, 'aseli');
  assert.equal(DEFAULT_SKIN_BY_VEHICLE['bajaj-sultan'], 'bajaj-sultan');
  assert.equal(getSkinLook('alphard', 'aseli').defaultVehicleId, 'aseli');
  assert.notEqual(getSkinColor('alphard', getVehicle('aseli').color), getVehicle('aseli').color);
  assert.equal(getSkinColor('missing-skin', getVehicle('aseli').color), getVehicle('aseli').color);
});
