import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getFallbackRacingAction, predictRacingAction, type RacingPolicy } from '../src/core/racingAi.ts';

function zeroPolicy(): RacingPolicy {
  return {
    format: 'vehicle-racing-policy-v1', observationSize: 7, hiddenSize: 64, activation: 'tanh',
    weights: {
      inputWeight: Array.from({ length: 64 }, () => Array(7).fill(0)), inputBias: Array(64).fill(0),
      hiddenWeight: Array.from({ length: 64 }, () => Array(64).fill(0)), hiddenBias: Array(64).fill(0),
      outputWeight: Array.from({ length: 3 }, () => Array(64).fill(0)), outputBias: Array(3).fill(0),
    },
  };
}

test('learned racing policy returns bounded steering, throttle, and brake controls', () => {
  const action = predictRacingAction(zeroPolicy(), [0.2, 0.55, 0.84, 0.1, -0.15, -0.3, 0.7]);
  assert.equal(action.steer, 0);
  assert.equal(action.throttle, 0.5);
  assert.equal(action.brake, 0.5);
  assert.ok(action.steer >= -1 && action.steer <= 1);
  assert.ok(action.throttle >= 0 && action.throttle <= 1);
  assert.ok(action.brake >= 0 && action.brake <= 1);
});

test('invalid model observations safely use the native fallback controller', () => {
  const action = predictRacingAction(zeroPolicy(), [Number.NaN, 0.4, 0.8, 0, 0, 0, 0.7]);
  assert.ok(Object.values(action).every(Number.isFinite));
});

test('fallback racing controller limits outputs to valid control ranges', () => {
  const action = getFallbackRacingAction([1, 1, 0.72, 1.5, 1.5, -1, 0.2]);
  assert.ok(action.steer >= -1 && action.steer <= 1);
  assert.ok(action.throttle >= 0 && action.throttle <= 1);
  assert.ok(action.brake >= 0 && action.brake <= 1);
});
