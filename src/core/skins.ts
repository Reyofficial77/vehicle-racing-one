import type { VehicleCategory, VehicleId } from './vehicles.ts';

export interface SkinLook {
  id: string;
  name: string;
  category: VehicleCategory;
  defaultVehicleId: VehicleId;
  color: number;
}

export const SKIN_LOOKS: Record<string, SkinLook> = {
  'supra-bapak': { id: 'supra-bapak', name: 'Supra Bapak', category: 'motorcycle', defaultVehicleId: 'supra-bapak', color: 0x8fe1d3 },
  'motor-butut': { id: 'motor-butut', name: 'Motor Butut', category: 'motorcycle', defaultVehicleId: 'supra-bapak', color: 0x777a79 },
  'vario-racing': { id: 'vario-racing', name: 'Vario Racing', category: 'motorcycle', defaultVehicleId: 'supra-bapak', color: 0xe34f4f },
  'mega-beat': { id: 'mega-beat', name: 'Mega Beat', category: 'motorcycle', defaultVehicleId: 'supra-bapak', color: 0x5a9dd7 },
  'supra-meletup': { id: 'supra-meletup', name: 'Supra Meletup', category: 'motorcycle', defaultVehicleId: 'supra-bapak', color: 0xed9a38 },
  aseli: { id: 'aseli', name: 'Aseli', category: 'car', defaultVehicleId: 'aseli', color: 0xe8b66f },
  alphard: { id: 'alphard', name: 'Alphard', category: 'car', defaultVehicleId: 'aseli', color: 0xe7e5dc },
  'kijang-broken': { id: 'kijang-broken', name: 'Kijang Broken', category: 'car', defaultVehicleId: 'aseli', color: 0x66745d },
  'car-i-iam': { id: 'car-i-iam', name: "Car i i'am", category: 'car', defaultVehicleId: 'aseli', color: 0x8b6cae },
  'mobil-leceng': { id: 'mobil-leceng', name: 'Mobil Leceng', category: 'car', defaultVehicleId: 'aseli', color: 0xc7a63c },
  'bajaj-sultan': { id: 'bajaj-sultan', name: 'Bajaj Sultan', category: 'bajaj', defaultVehicleId: 'bajaj-sultan', color: 0xe4a04e },
  'bajaj-racing': { id: 'bajaj-racing', name: 'Bajaj Racing', category: 'bajaj', defaultVehicleId: 'bajaj-sultan', color: 0xd94d43 },
  'bajaj-sport': { id: 'bajaj-sport', name: 'Bajaj Sport', category: 'bajaj', defaultVehicleId: 'bajaj-sultan', color: 0x4b82c3 },
  'bajaj-tua': { id: 'bajaj-tua', name: 'Bajaj Tua', category: 'bajaj', defaultVehicleId: 'bajaj-sultan', color: 0x987b45 },
  'bajaj-rongsok': { id: 'bajaj-rongsok', name: 'Bajaj Rongsok', category: 'bajaj', defaultVehicleId: 'bajaj-sultan', color: 0x8a6452 },
};

export const DEFAULT_SKIN_BY_VEHICLE: Record<VehicleId, string> = {
  'supra-bapak': 'supra-bapak',
  aseli: 'aseli',
  'bajaj-sultan': 'bajaj-sultan',
};

export function getSkinLook(skinId: string, fallbackVehicleId: VehicleId): SkinLook {
  return SKIN_LOOKS[skinId] ?? SKIN_LOOKS[DEFAULT_SKIN_BY_VEHICLE[fallbackVehicleId]];
}

export function getSkinColor(skinId: string, fallbackColor: number): number {
  return SKIN_LOOKS[skinId]?.color ?? fallbackColor;
}
