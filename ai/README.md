# Vehicle Racing 1 — Native Racing AI

This folder contains the reproducible offline training pipeline for the game's first learned racing policy. It does not call Gemini, OpenAI, or any hosted inference service and requires no AI API key.

## Model

- Policy: compact MLP (`7 → 64 → 64 → 3`) with `tanh` activations.
- Training: expert behavior-cloning warm-start followed by PPO fine-tuning.
- Inputs: normalized track curvature, speed, surface grip, lateral offset, heading error, preview curvature, and safe-speed estimate.
- Outputs: steering, throttle, and brake controls.
- Browser inference: plain TypeScript matrix operations in `src/core/racingAi.ts`; model weights are served as `public/ai/racing-policy-v1.json`.

## Reproduce training

Python 3.10+ is recommended. Install dependencies and run:

```bash
python -m pip install -r ai/requirements.txt
python ai/train_racing_ai.py --steps 524288 --bc-samples 131072 --eval-episodes 300 --out public/ai
```

The training script writes `racing-policy-v1.json` and `training-metrics.json` to the selected output folder. The browser receives only the compact quantized policy weights; PyTorch is not shipped to players.

## Validation status

The trained policy used 131,072 behavior-cloning samples (18 epochs) and 524,288 PPO environment steps. On 300 held-out procedural track episodes, it completed 246 laps (82.0%), went off-track in 36 episodes (12.0%), and timed out in 18 episodes (6.0%). See `ai/training-metrics.json`.

## Important limitations

The offline training simulator is a procedural top-down approximation of the game's route-following dynamics, not the full Three.js/Rapier runtime. The game currently uses kinematic AI bodies, and the learned policy controls their speed, steering error, and lateral line offset. The first version does not yet learn overtaking, opponent avoidance, collisions, traffic tactics, or vehicle-class-specific handling. Validate it in the browser on every map, weather, and difficulty before treating it as competitive AI. Collect in-game telemetry and retrain against the production physics as those systems mature.
