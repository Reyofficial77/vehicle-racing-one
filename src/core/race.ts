export type RaceMode = 'circuit' | 'time-trial';
export type RacePhase = 'grid' | 'countdown' | 'racing' | 'finished';

export interface RaceProgress {
  phase: RacePhase;
  mode: RaceMode;
  lap: number;
  totalLaps: number;
  nextCheckpoint: number;
  checkpointsPassed: number;
  startTime: number | null;
  finishTime: number | null;
  lastLapTime: number | null;
  bestLapTime: number | null;
  lapStartedAt: number | null;
  invalidLap: boolean;
}

export function createRaceProgress(mode: RaceMode, totalLaps = 3, bestLapTime: number | null = null): RaceProgress {
  return { phase: 'grid', mode, lap: 1, totalLaps: Math.max(1, totalLaps), nextCheckpoint: 0, checkpointsPassed: 0, startTime: null, finishTime: null, lastLapTime: null, bestLapTime, lapStartedAt: null, invalidLap: false };
}

export function startRace(progress: RaceProgress, now: number): RaceProgress {
  if (progress.phase !== 'grid' && progress.phase !== 'countdown') return progress;
  return { ...progress, phase: 'racing', startTime: now, lapStartedAt: now };
}

export function passCheckpoint(progress: RaceProgress, checkpointIndex: number, checkpointCount: number, now: number): RaceProgress {
  if (progress.phase !== 'racing' || checkpointCount < 2 || checkpointIndex !== progress.nextCheckpoint) return progress;
  let next = { ...progress, checkpointsPassed: progress.checkpointsPassed + 1, nextCheckpoint: (checkpointIndex + 1) % checkpointCount };
  if (checkpointIndex === 0 && progress.checkpointsPassed > 0) {
    const lapTime = Math.max(0, now - (progress.lapStartedAt ?? now));
    next = { ...next, lastLapTime: lapTime, bestLapTime: progress.bestLapTime === null ? lapTime : Math.min(progress.bestLapTime, lapTime), lapStartedAt: now, lap: progress.lap + 1 };
    if (next.lap > progress.totalLaps) next = { ...next, phase: 'finished', finishTime: now };
  }
  return next;
}

export function raceElapsed(progress: RaceProgress, now: number): number {
  if (progress.startTime === null) return 0;
  return Math.max(0, ((progress.finishTime ?? now) - progress.startTime) / 1000);
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const whole = Math.floor(safe % 60);
  const millis = Math.floor((safe % 1) * 1000);
  return `${String(minutes).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}
