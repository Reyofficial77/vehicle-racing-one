export type MapId = 'desert' | 'cliff' | 'forest' | 'city';
export interface MapConfig { id: MapId; name: string; subtitle: string; accent: string; ground: number; road: number; fog: number; surface: 'asphalt' | 'wet-asphalt' | 'sand' | 'gravel' | 'mud'; }
export const MAPS: MapConfig[] = [
  { id: 'desert', name: 'Sandstorm Circuit', subtitle: 'DESERT · OPEN HIGH-SPEED', accent: '#d7a66d', ground: 0x9c7549, road: 0x353536, fog: 0xc8a779, surface: 'sand' },
  { id: 'cliff', name: 'Edge of Danger', subtitle: 'CLIFF · ELEVATED HAIRPINS', accent: '#86a8b8', ground: 0x4d6069, road: 0x34393d, fog: 0x84979e, surface: 'gravel' },
  { id: 'forest', name: 'Wildwood Circuit', subtitle: 'FOREST · TECHNICAL SECTORS', accent: '#73a58b', ground: 0x385b48, road: 0x343b3a, fog: 0x7b9786, surface: 'mud' },
  { id: 'city', name: 'Downtown Rush', subtitle: 'CITY · NIGHT STREET RACING', accent: '#a1a4cf', ground: 0x444950, road: 0x292d33, fog: 0x858a9a, surface: 'asphalt' },
];
export function getMap(id: MapId): MapConfig { return MAPS.find((map) => map.id === id) ?? MAPS[0]; }
