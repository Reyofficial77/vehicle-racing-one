export type VehicleCategory = 'motorcycle' | 'car' | 'bajaj';
export type VehicleId = 'supra-bapak' | 'aseli' | 'bajaj-sultan';

export interface VehicleConfig {
  id: VehicleId;
  name: string;
  category: VehicleCategory;
  maxSpeed: number;
  acceleration: number;
  brakeForce: number;
  steering: number;
  grip: number;
  durability: number;
  mass: number;
  wheelCount: number;
  nitroCapacity: number;
  color: number;
  stats: { speed: number; agility: number; durability: number; acceleration: number; stability: number; braking: number };
}

export const VEHICLES: Record<VehicleId, VehicleConfig> = {
  'supra-bapak': { id: 'supra-bapak', name: 'Supra Bapak', category: 'motorcycle', maxSpeed: 49, acceleration: 18, brakeForce: 25, steering: 1.65, grip: 0.94, durability: 100, mass: 145, wheelCount: 2, nitroCapacity: 100, color: 0x8fe1d3, stats: { speed: 85, agility: 95, durability: 45, acceleration: 90, stability: 55, braking: 75 } },
  aseli: { id: 'aseli', name: 'Aseli', category: 'car', maxSpeed: 54, acceleration: 14, brakeForce: 32, steering: 1.2, grip: 1.08, durability: 100, mass: 1280, wheelCount: 4, nitroCapacity: 100, color: 0xe8b66f, stats: { speed: 90, agility: 70, durability: 90, acceleration: 80, stability: 95, braking: 90 } },
  'bajaj-sultan': { id: 'bajaj-sultan', name: 'Bajaj Sultan', category: 'bajaj', maxSpeed: 34, acceleration: 9, brakeForce: 20, steering: 1.05, grip: 0.88, durability: 100, mass: 480, wheelCount: 3, nitroCapacity: 100, color: 0xe4a04e, stats: { speed: 55, agility: 60, durability: 75, acceleration: 55, stability: 60, braking: 60 } },
};

export const VEHICLE_LIST = Object.values(VEHICLES);

export function getVehicle(id: string): VehicleConfig {
  const vehicle = VEHICLES[id as VehicleId];
  if (!vehicle) throw new Error(`Unknown vehicle: ${id}`);
  return vehicle;
}

export function validateVehicleConfig(config: VehicleConfig): string[] {
  const errors: string[] = [];
  if (!config.id || !config.name) errors.push('Vehicle id and name are required.');
  if (!['motorcycle', 'car', 'bajaj'].includes(config.category)) errors.push('Invalid vehicle category.');
  for (const key of ['maxSpeed', 'acceleration', 'brakeForce', 'steering', 'grip', 'durability', 'mass', 'wheelCount', 'nitroCapacity'] as const) {
    if (!Number.isFinite(config[key]) || config[key] <= 0) errors.push(`${key} must be a positive number.`);
  }
  const expected = config.category === 'motorcycle' ? 2 : config.category === 'car' ? 4 : 3;
  if (config.wheelCount !== expected) errors.push(`${config.category} must have ${expected} wheels.`);
  return errors;
}

export function steeringYawRate(vehicle: VehicleConfig, steering: number, forwardSpeed: number, handbrake = false): number {
  const input = Math.max(-1, Math.min(1, steering));
  const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 14);
  const categoryRate = vehicle.category === 'motorcycle' ? 1.0 : vehicle.category === 'car' ? 0.72 : 0.58;
  const direction = forwardSpeed < -0.1 ? -1 : 1;
  return -input * categoryRate * speedFactor * (handbrake ? 1.3 : 1) * direction;
}

export function applyDurability(base: VehicleConfig, durability: number) {
  const value = Math.max(0, Math.min(100, durability));
  const factor = value === 0 ? 0.28 : value <= 25 ? 0.42 : value <= 50 ? 0.68 : value <= 75 ? 0.86 : 1;
  return { maxSpeed: base.maxSpeed * factor, acceleration: base.acceleration * factor, steering: base.steering * (value <= 25 ? 0.65 : 1), factor };
}
