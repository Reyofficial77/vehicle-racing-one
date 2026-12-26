export interface RacingPolicy {
  format: 'vehicle-racing-policy-v1';
  observationSize: 7;
  hiddenSize: 64;
  activation: 'tanh';
  weights: {
    inputWeight: number[][];
    inputBias: number[];
    hiddenWeight: number[][];
    hiddenBias: number[];
    outputWeight: number[][];
    outputBias: number[];
  };
}

export interface RacingAction {
  steer: number;
  throttle: number;
  brake: number;
}

interface EncodedPolicy {
  format: string;
  observationSize: number;
  hiddenSize: number;
  activation: string;
  weightsEncoding: string;
  shapes: number[][];
  scales: number[];
  weightsBase64: string;
}

let policyRequest: Promise<RacingPolicy | null> | null = null;

function decodePolicy(raw: EncodedPolicy): RacingPolicy {
  if (raw.format !== 'vehicle-racing-policy-v1' || raw.observationSize !== 7 || raw.hiddenSize !== 64 || raw.weightsEncoding !== 'int16-base64' || raw.shapes.length !== 6 || raw.scales.length !== 6) {
    throw new Error('Unsupported Vehicle Racing AI policy format.');
  }
  const binary = atob(raw.weightsBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const view = new DataView(bytes.buffer);
  let offset = 0;
  const tensor = (shape: number[], scale: number): number[] | number[][] => {
    const values = Array.from({ length: shape.reduce((a, b) => a * b, 1) }, () => {
      const value = view.getInt16(offset, true) * scale;
      offset += 2;
      return value;
    });
    return shape.length === 1
      ? values
      : Array.from({ length: shape[0] }, (_, row) => values.slice(row * shape[1], (row + 1) * shape[1]));
  };
  const tensors = raw.shapes.map((shape, index) => tensor(shape, raw.scales[index]));
  if (offset !== bytes.byteLength) throw new Error('Vehicle Racing AI weight payload has an invalid size.');
  return {
    format: 'vehicle-racing-policy-v1',
    observationSize: 7,
    hiddenSize: 64,
    activation: 'tanh',
    weights: {
      inputWeight: tensors[0] as number[][],
      inputBias: tensors[1] as number[],
      hiddenWeight: tensors[2] as number[][],
      hiddenBias: tensors[3] as number[],
      outputWeight: tensors[4] as number[][],
      outputBias: tensors[5] as number[],
    },
  };
}

export function loadRacingPolicy(): Promise<RacingPolicy | null> {
  if (!policyRequest) {
    policyRequest = fetch('/ai/racing-policy-v1.json')
      .then(async (response) => {
        if (!response.ok) throw new Error(`AI policy request failed: ${response.status}`);
        return decodePolicy(await response.json() as EncodedPolicy);
      })
      .catch((error: unknown) => {
        console.warn('Vehicle Racing AI model could not be loaded; using the built-in fallback controller.', error);
        return null;
      });
  }
  return policyRequest;
}

function dense(input: number[], weights: number[][], bias: number[], activate: boolean): number[] {
  return weights.map((row, index) => {
    let value = bias[index] ?? 0;
    for (let i = 0; i < input.length; i++) value += row[i] * input[i];
    return activate ? Math.tanh(value) : value;
  });
}

export function predictRacingAction(model: RacingPolicy, observation: number[]): RacingAction {
  if (observation.length !== model.observationSize || observation.some((value) => !Number.isFinite(value))) {
    return getFallbackRacingAction(observation);
  }
  const first = dense(observation, model.weights.inputWeight, model.weights.inputBias, true);
  const second = dense(first, model.weights.hiddenWeight, model.weights.hiddenBias, true);
  const output = dense(second, model.weights.outputWeight, model.weights.outputBias, false);
  return {
    steer: Math.tanh(output[0] ?? 0),
    throttle: (Math.tanh(output[1] ?? 0) + 1) * 0.5,
    brake: (Math.tanh(output[2] ?? 0) + 1) * 0.5,
  };
}

export function getFallbackRacingAction(observation: number[]): RacingAction {
  const safeValue = (index: number, fallback = 0) => Number.isFinite(observation[index]) ? observation[index] : fallback;
  const curvature = safeValue(0) / 35;
  const speed = Math.max(0, safeValue(1)) * 50;
  const grip = Math.max(0.35, safeValue(2, 1));
  const lateral = safeValue(3) * 8;
  const heading = safeValue(4) * 0.7;
  const preview = safeValue(5) / 35;
  const safeSpeed = Math.sqrt(grip * 8 / Math.max(Math.abs(curvature), 0.001));
  const previewSafeSpeed = Math.sqrt(grip * 8 / Math.max(Math.abs(preview), 0.001));
  const targetSpeed = Math.min(49, Math.min(safeSpeed, previewSafeSpeed * 0.9) * 0.84);
  const yawTarget = speed * curvature - 1.1 * heading - 0.38 * (lateral / 8);
  const steeringAuthority = Math.max(speed / 20 * 0.72 * grip, 0.08);
  const steer = Math.max(-1, Math.min(1, yawTarget / steeringAuthority));
  const acceleration = Math.max(-1, Math.min(1, (targetSpeed - speed) * 0.16));
  return {
    steer,
    throttle: Math.max(0, Math.min(1, 0.55 + acceleration * 0.5)),
    brake: Math.max(0, Math.min(1, -acceleration)),
  };
}
