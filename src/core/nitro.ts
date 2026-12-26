export interface NitroState { energy: number; active: boolean; }
export function updateNitro(state: NitroState, requested: boolean, deltaSeconds: number, consumption = 35, recharge = 10): NitroState {
  const dt = Math.max(0, Math.min(deltaSeconds, 0.25));
  const active = requested && state.energy > 0;
  const energy = Math.max(0, Math.min(100, state.energy + (active ? -consumption : recharge) * dt));
  return { energy, active: active && energy > 0 };
}
