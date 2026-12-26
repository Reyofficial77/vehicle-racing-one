export type WeatherKind = 'clear' | 'cloudy' | 'rain' | 'heavy-rain' | 'fog' | 'sandstorm';
export type TimeOfDay = 'morning' | 'day' | 'sunset' | 'night';
export const WEATHER_TYPES: WeatherKind[] = ['clear', 'cloudy', 'rain', 'heavy-rain', 'fog', 'sandstorm'];
const GRIP: Record<WeatherKind, number> = { clear: 1, cloudy: 1, rain: 0.86, 'heavy-rain': 0.72, fog: 0.96, sandstorm: 0.84 };
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
}
export function createWeatherSequence(seed: number, count = 8): WeatherKind[] {
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => WEATHER_TYPES[Math.floor(random() * WEATHER_TYPES.length)]);
}
export function weatherGrip(weather: WeatherKind, surface: 'asphalt' | 'wet-asphalt' | 'sand' | 'gravel' | 'mud' | 'grass'): number {
  const base = { asphalt: 1, 'wet-asphalt': 0.78, sand: 0.62, gravel: 0.72, mud: 0.58, grass: 0.66 }[surface];
  return Math.max(0.35, base * GRIP[weather]);
}
export function timeOfDay(elapsedSeconds: number, cycleSeconds = 480): TimeOfDay {
  const phase = ((elapsedSeconds % cycleSeconds) + cycleSeconds) % cycleSeconds / cycleSeconds;
  if (phase < 0.2) return 'morning';
  if (phase < 0.58) return 'day';
  if (phase < 0.76) return 'sunset';
  return 'night';
}
