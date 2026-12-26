export interface RaceRewardInput { position: number; bestLap: boolean; cleanRace: boolean; finished: boolean; }
export function calculateReward(input: RaceRewardInput) {
  let xp = input.finished ? 100 : 0;
  let rc = input.finished ? 200 : 0;
  if (input.position === 1) { xp += 100; rc += 300; }
  else if (input.position === 2) { xp += 60; rc += 200; }
  else if (input.position === 3) { xp += 30; rc += 100; }
  if (input.bestLap) { xp += 25; rc += 75; }
  if (input.cleanRace) { xp += 50; rc += 100; }
  return { xp, rc };
}
