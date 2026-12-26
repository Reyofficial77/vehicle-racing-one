import { useEffect, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { getVehicle, applyDurability, steeringYawRate } from '../core/vehicles';
import { getSkinColor } from '../core/skins';
import { createRaceProgress, passCheckpoint, raceElapsed, startRace, type RaceMode } from '../core/race';
import { getMap, type MapId } from '../core/maps';
import { createWeatherSequence, weatherGrip, timeOfDay, type WeatherKind } from '../core/weather';
import { updateNitro } from '../core/nitro';
import { getFallbackRacingAction, loadRacingPolicy, predictRacingAction } from '../core/racingAi';

export interface DriveInput { throttle: number; brake: number; steer: number; nitro: boolean; handbrake: boolean; camera: boolean; }
export interface RaceSnapshot { speed: number; lap: number; totalLaps: number; time: number; bestLapTime: number | null; durability: number; nitro: number; weather: WeatherKind; weatherSeed: number; collisionCount: number; position: number; phase: 'countdown' | 'racing' | 'finished'; }
interface Props { vehicleId: string; skinId: string; mapId: MapId; laps: number; mode: RaceMode; aiCount: number; difficulty: 'easy' | 'normal' | 'hard' | 'expert'; graphics: string; started: boolean; paused: boolean; inputRef: MutableRefObject<DriveInput>; onUpdate: (snapshot: RaceSnapshot) => void; onFinish: (snapshot: RaceSnapshot) => void; onPause: () => void; onError: (message: string) => void; }
const FIXED_DT = 1 / 60;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function buildRoute(mapId: MapId) {
  const layouts: Record<MapId, [number, number, number][]> = {
    desert: [[-48, 0, -56], [10, 0, -60], [62, 0, -48], [74, 0, -8], [63, 0, 45], [15, 0, 58], [-42, 0, 53], [-74, 0, 12], [-68, 0, -28]],
    cliff: [[-42, 0, -58], [14, 0, -54], [52, 0, -39], [68, 0, -8], [44, 0, 8], [66, 0, 38], [22, 0, 58], [-20, 0, 46], [-58, 0, 27], [-72, 0, -12]],
    forest: [[-50, 0, -48], [-8, 0, -62], [34, 0, -48], [62, 0, -20], [52, 0, 8], [70, 0, 40], [26, 0, 58], [-12, 0, 46], [-54, 0, 52], [-72, 0, 14], [-58, 0, -18]],
    city: [[-52, 0, -56], [42, 0, -56], [65, 0, -38], [65, 0, 30], [48, 0, 52], [-44, 0, 52], [-66, 0, 34], [-66, 0, -32]],
  };
  return new THREE.CatmullRomCurve3(layouts[mapId].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'catmullrom', 0.35);
}

function makeVehicle(category: string, color: number) {
  const root = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.43, metalness: 0.28 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x171c24, roughness: 0.86 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x192c3b, metalness: 0.22, roughness: 0.18 });
  const addBox = (w: number, h: number, d: number, material: THREE.Material, y: number, z = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(0, y, z); mesh.castShadow = true; root.add(mesh); return mesh;
  };
  const wheels: THREE.Mesh[] = [];
  const wheelGeometry = new THREE.CylinderGeometry(0.38, 0.38, 0.24, 18);
  if (category === 'motorcycle') {
    const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.7, 10), dark); frame.rotation.x = Math.PI / 2; frame.position.y = 0.65; root.add(frame);
    addBox(0.55, 0.34, 0.88, paint, 0.93, 0.05);
    const tank = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), paint); tank.scale.set(0.8, 0.75, 1.1); tank.position.set(0, 1.06, -0.13); root.add(tank);
    addBox(0.28, 0.5, 0.32, dark, 1.15, 0.55);
    for (const z of [-1.12, 1.12]) { const wheel = new THREE.Mesh(wheelGeometry, dark); wheel.rotation.z = Math.PI / 2; wheel.position.set(0, 0.4, z); root.add(wheel); wheels.push(wheel); }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.05, 8), dark); bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.35, -0.88); root.add(bar);
  } else if (category === 'bajaj') {
    addBox(1.65, 0.82, 2.05, paint, 0.92, 0.1);
    addBox(1.25, 0.62, 1.04, glass, 1.55, -0.28);
    addBox(1.45, 0.22, 0.92, paint, 1.91, -0.27);
    for (const [x, z] of [[-0.72, -0.92], [0.72, -0.92], [0, 1.1]] as [number, number][]) { const wheel = new THREE.Mesh(wheelGeometry, dark); wheel.rotation.z = Math.PI / 2; wheel.position.set(x, 0.4, z); root.add(wheel); wheels.push(wheel); }
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 0.12), new THREE.MeshBasicMaterial({ color: 0xf8ebbe })); head.position.set(0, 1.35, -1.01); root.add(head);
  } else {
    addBox(1.85, 0.68, 3.55, paint, 0.85, 0.05);
    addBox(1.54, 0.72, 1.72, glass, 1.42, -0.23);
    addBox(1.73, 0.16, 0.72, paint, 1.04, -1.38);
    for (const x of [-0.91, 0.91]) for (const z of [-1.18, 1.2]) { const wheel = new THREE.Mesh(wheelGeometry, dark); wheel.rotation.z = Math.PI / 2; wheel.position.set(x, 0.43, z); root.add(wheel); wheels.push(wheel); }
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.14, 0.09), new THREE.MeshBasicMaterial({ color: 0xf6e6ba })); head.position.set(0, 0.95, -1.83); root.add(head);
  }
  root.traverse((node) => { if ((node as THREE.Mesh).isMesh) { (node as THREE.Mesh).castShadow = true; (node as THREE.Mesh).receiveShadow = true; } });
  return { root, wheels };
}

function makeTrack(scene: THREE.Scene, route: THREE.CatmullRomCurve3, map: ReturnType<typeof getMap>) {
  const segments = 280; const halfWidth = 9; const vertices: number[] = []; const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments; const point = route.getPointAt(t); const tangent = route.getTangentAt(t).normalize();
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    vertices.push(point.x - side.x * halfWidth, 0.03, point.z - side.z * halfWidth, point.x + side.x * halfWidth, 0.03, point.z + side.z * halfWidth);
    if (i < segments) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
  const road = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: map.road, roughness: 0.93, side: THREE.DoubleSide })); road.receiveShadow = true; scene.add(road);
  const edgeGeometry = new THREE.BufferGeometry(); const edgeVertices: number[] = [];
  for (let i = 0; i <= segments; i++) { const point = route.getPointAt(i / segments); const tangent = route.getTangentAt(i / segments).normalize(); const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize(); for (const offset of [-9.15, 9.15]) edgeVertices.push(point.x + side.x * offset, 0.07, point.z + side.z * offset); }
  edgeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(edgeVertices, 3));
  const edge = new THREE.LineSegments(edgeGeometry, new THREE.LineBasicMaterial({ color: 0xf2e6cf, transparent: true, opacity: 0.6 })); scene.add(edge);
  const checkpoints = Array.from({ length: 8 }, (_, i) => route.getPointAt(i / 8));
  const gateMaterial = new THREE.MeshBasicMaterial({ color: map.ground, transparent: true, opacity: 0.08, side: THREE.DoubleSide });
  checkpoints.forEach((point, i) => { const gate = new THREE.Mesh(new THREE.PlaneGeometry(18, 5), gateMaterial); gate.position.set(point.x, 2.5, point.z); gate.rotation.y = -route.getTangentAt(i / 8).angleTo(new THREE.Vector3(0, 0, -1)); scene.add(gate); });
  return { checkpoints, halfWidth };
}

function makeScenery(scene: THREE.Scene, mapId: MapId, route: THREE.CatmullRomCurve3) {
  const random = (() => { let seed = mapId.length * 701; return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  const colors = mapId === 'forest' ? [0x244536, 0x315c46, 0x486d51] : mapId === 'city' ? [0x39404b, 0x454c59, 0x535a66] : mapId === 'cliff' ? [0x59636a, 0x697176, 0x434d54] : [0x967048, 0xb58a5e, 0xc4a477];
  const material = colors.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
  for (let i = 0; i < 110; i++) {
    const angle = random() * Math.PI * 2; const radius = 88 + random() * 54; const x = Math.cos(angle) * radius; const z = Math.sin(angle) * radius;
    const nearest = route.getPointAt(random()); if (Math.hypot(x - nearest.x, z - nearest.z) < 20) continue;
    const height = mapId === 'city' ? 4 + random() * 15 : mapId === 'forest' ? 5 + random() * 10 : 2 + random() * 8;
    const geo = mapId === 'forest' ? new THREE.ConeGeometry(1.8 + random() * 1.6, height, 7) : new THREE.BoxGeometry(4 + random() * 5, height, 4 + random() * 5);
    const prop = new THREE.Mesh(geo, material[Math.floor(random() * material.length)]); prop.position.set(x, height / 2, z); prop.castShadow = true; scene.add(prop);
  }
}

export default function RaceScene({ vehicleId, skinId, mapId, laps, mode, aiCount, difficulty, graphics, started, paused, inputRef, onUpdate, onFinish, onPause, onError }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onUpdate, onFinish, onPause, onError }); callbacks.current = { onUpdate, onFinish, onPause, onError };
  const flags = useRef({ started, paused }); flags.current = { started, paused };
  useEffect(() => {
    const host = hostRef.current; if (!host) return;
    let cancelled = false; let frame = 0; let renderer: THREE.WebGLRenderer | null = null; let world: RAPIER.World | null = null; let resizeObserver: ResizeObserver | null = null; let eventQueue: RAPIER.EventQueue | null = null;
    const cleanup: (() => void)[] = [];
    const run = async () => {
      await RAPIER.init(); if (cancelled) return;
      const aiPolicy = await loadRacingPolicy(); if (cancelled) return;
      const vehicle = getVehicle(vehicleId); const map = getMap(mapId);
      const scene = new THREE.Scene(); const fog = new THREE.Fog(map.fog, 100, 245); scene.background = new THREE.Color(map.fog); scene.fog = fog;
      const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 500); camera.position.set(0, 12, 18);
      try { renderer = new THREE.WebGLRenderer({ antialias: graphics === 'high', alpha: false, powerPreference: 'high-performance' }); }
      catch { callbacks.current.onError('WebGL could not be initialized. Try enabling hardware acceleration or lowering browser graphics settings.'); return; }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, graphics === 'low' ? 1 : graphics === 'medium' ? 1.3 : 1.65)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.shadowMap.enabled = graphics !== 'low'; renderer.shadowMap.type = THREE.PCFSoftShadowMap; host.appendChild(renderer.domElement);
      const hemisphere = new THREE.HemisphereLight(0xdce7ed, 0x3e3428, 2.0); scene.add(hemisphere);
      const sun = new THREE.DirectionalLight(0xffe3bb, 3.1); sun.position.set(-42, 72, 30); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); scene.add(sun);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: map.ground, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.65; ground.receiveShadow = true; scene.add(ground);
      const route = buildRoute(mapId); const { checkpoints, halfWidth } = makeTrack(scene, route, map); makeScenery(scene, mapId, route);
      world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.timestep = FIXED_DT; eventQueue = new RAPIER.EventQueue(true);
      const floorBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -1.25, 0)); world.createCollider(RAPIER.ColliderDesc.cuboid(300, 0.5, 300).setFriction(1.2), floorBody);
      const start = route.getPointAt(0); const tangent = route.getTangentAt(0).normalize(); const spawn = start.clone().sub(tangent.clone().multiplyScalar(13));
      const bodyDesc = RAPIER.RigidBodyDesc.dynamic().setTranslation(spawn.x, 1.1, spawn.z).setLinearDamping(0.16).setAngularDamping(vehicle.category === 'motorcycle' ? 2.8 : 3.3).setCanSleep(false);
      const body = world.createRigidBody(bodyDesc); const initialYaw = Math.atan2(-tangent.x, -tangent.z); body.setRotation({ x: 0, y: Math.sin(initialYaw / 2), z: 0, w: Math.cos(initialYaw / 2) }, true); const colliderDesc = RAPIER.ColliderDesc.cuboid(vehicle.category === 'car' ? 0.92 : 0.72, vehicle.category === 'motorcycle' ? 0.54 : 0.65, vehicle.category === 'car' ? 1.7 : 1.18).setMass(vehicle.mass).setFriction(1.2).setRestitution(0.08).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS); const playerCollider = world.createCollider(colliderDesc, body);
      const visual = makeVehicle(vehicle.category, getSkinColor(skinId, vehicle.color)); scene.add(visual.root);
      const aiDrivers = Array.from({ length: mode === 'circuit' ? clamp(aiCount, 1, 11) : 0 }, (_, index) => {
        const progress = -0.025 - index * 0.012;
        const parameter = ((progress % 1) + 1) % 1;
        const point = route.getPointAt(parameter);
        const tangentAtPoint = route.getTangentAt(parameter);
        const yaw = Math.atan2(-tangentAtPoint.x, -tangentAtPoint.z);
        const body = world!.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(point.x, 0.95, point.z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }));
        world!.createCollider(RAPIER.ColliderDesc.cuboid(0.8, 0.55, 1.25).setFriction(1.1).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body);
        const aiVisual = makeVehicle('car', [0x79a6c4, 0xa5a7ad, 0xb87968, 0x95b188, 0x9a8fc0, 0xc9a76f][index % 6]);
        scene.add(aiVisual.root);
        const difficultyScale = { easy: 0.66, normal: 0.74, hard: 0.83, expert: 0.9 }[difficulty];
        const maxSpeed = 50 * difficultyScale * (0.94 + (index % 4) * 0.025);
        return { body, visual: aiVisual, progress, speed: Math.min(12, maxSpeed * 0.28), maxSpeed, lateralOffset: 0, headingError: 0 };
      });
      const routeLength = route.getLength();
      const wrapParameter = (value: number) => ((value % 1) + 1) % 1;
      const routeCurvatureAt = (parameter: number) => {
        const delta = Math.max(0.002, Math.min(0.012, 5 / routeLength));
        const before = route.getTangentAt(wrapParameter(parameter - delta)).normalize();
        const after = route.getTangentAt(wrapParameter(parameter + delta)).normalize();
        const crossY = new THREE.Vector3().crossVectors(before, after).y;
        const signedAngle = Math.atan2(-crossY, clamp(before.dot(after), -1, 1));
        return signedAngle / (routeLength * delta * 2);
      };
      const weatherSeed = Math.floor(Math.random() * 0xffffffff); const weatherSequence = createWeatherSequence(weatherSeed, 32); let weather: WeatherKind = weatherSequence[0]; let weatherIndex = 0; let weatherTimer = 0; let elapsed = 0; let raceClockMs = 0; let accumulator = 0; let lastTime = performance.now(); let lastUi = 0; let durability = 100; let collisionCount = 0; let nitro = { energy: 100, active: false }; let progress = createRaceProgress(mode, laps); let finished = false; let offTrackTime = 0; let previousCheckpoint = spawn.clone();
      const particles = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: mapId === 'desert' ? 0xd5ba91 : 0xcfe0e8, size: mapId === 'desert' ? 0.7 : 0.35, transparent: true, opacity: 0.22 }));
      const particlePositions = new Float32Array(420 * 3); for (let i = 0; i < 420; i++) { particlePositions[i * 3] = (Math.random() - 0.5) * 160; particlePositions[i * 3 + 1] = Math.random() * 24; particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 160; } particles.geometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3)); scene.add(particles);
      const racePosition = () => { const playerProgress = Math.max(0, (progress.checkpointsPassed - 1) / checkpoints.length); return 1 + aiDrivers.filter((driver) => driver.progress > playerProgress).length; };
      const updateSnapshot = (phase: RaceSnapshot['phase']) => { const velocity = body.linvel(); const speed = Math.hypot(velocity.x, velocity.z) * 3.6; callbacks.current.onUpdate({ speed, lap: Math.min(progress.lap, progress.totalLaps), totalLaps: progress.totalLaps, time: raceElapsed(progress, raceClockMs), bestLapTime: progress.bestLapTime, durability, nitro: nitro.energy, weather, weatherSeed, collisionCount, position: racePosition(), phase }); };
      const keyMap: Record<string, keyof DriveInput> = { w: 'throttle', arrowup: 'throttle', s: 'brake', arrowdown: 'brake', a: 'steer', arrowleft: 'steer', d: 'steer', arrowright: 'steer', shift: 'nitro', ' ': 'handbrake' };
      const held = new Set<string>(); let cameraMode = 0; let previousCameraButton = false; let previousTouchCamera = false; let previousStartButton = false; const keydown = (event: KeyboardEvent) => { const key = event.key.toLowerCase(); if (key === 'c' && !held.has('c')) cameraMode = (cameraMode + 1) % 2; if (keyMap[key]) { event.preventDefault(); held.add(key); } if (key === 'c') held.add('c'); }; const keyup = (event: KeyboardEvent) => held.delete(event.key.toLowerCase());
      window.addEventListener('keydown', keydown); window.addEventListener('keyup', keyup); cleanup.push(() => { window.removeEventListener('keydown', keydown); window.removeEventListener('keyup', keyup); });
      const checkpointRadius = 7.5;
      const animate = (now: number) => {
        frame = requestAnimationFrame(animate); const dt = Math.min((now - lastTime) / 1000, 0.05); lastTime = now;
        const activeGamepad = Array.from(navigator.getGamepads?.() ?? []).find((pad) => pad?.connected) ?? null;
        const startPressed = Boolean(activeGamepad?.buttons[9]?.pressed);
        if (startPressed && !previousStartButton) callbacks.current.onPause();
        previousStartButton = startPressed;
        const cameraPressed = Boolean(activeGamepad?.buttons[3]?.pressed);
        if ((cameraPressed && !previousCameraButton) || (inputRef.current.camera && !previousTouchCamera)) cameraMode = (cameraMode + 1) % 2;
        previousCameraButton = cameraPressed; previousTouchCamera = inputRef.current.camera;
        if (!flags.current.paused) {
          accumulator += dt; elapsed += dt;
          if (flags.current.started && progress.phase === 'grid') progress = startRace(progress, raceClockMs);
          if (flags.current.started && progress.phase === 'racing' && !finished) raceClockMs += dt * 1000;
          weatherTimer += dt; if (weatherTimer > 48) { weatherTimer = 0; weatherIndex = (weatherIndex + 1) % weatherSequence.length; weather = weatherSequence[weatherIndex]; }
          while (accumulator >= FIXED_DT) {
            const input = inputRef.current; const keyboardThrottle = [...held].some((key) => key === 'w' || key === 'arrowup') ? 1 : 0; const keyboardBrake = [...held].some((key) => key === 's' || key === 'arrowdown') ? 1 : 0; const keyboardSteer = [...held].some((key) => key === 'a' || key === 'arrowleft') ? -1 : [...held].some((key) => key === 'd' || key === 'arrowright') ? 1 : 0;
            const gamepadThrottle = activeGamepad?.buttons[7]?.value ?? 0; const gamepadBrake = activeGamepad?.buttons[6]?.value ?? 0; const gamepadSteer = Math.abs(activeGamepad?.axes[0] ?? 0) > 0.12 ? activeGamepad!.axes[0] : 0; const throttle = Math.max(input.throttle, keyboardThrottle, gamepadThrottle); const brake = Math.max(input.brake, keyboardBrake, gamepadBrake); const steer = input.steer !== 0 ? input.steer : keyboardSteer !== 0 ? keyboardSteer : gamepadSteer; const boost = input.nitro || held.has('shift') || Boolean(activeGamepad?.buttons[2]?.pressed); const handbrake = input.handbrake || held.has(' ') || Boolean(activeGamepad?.buttons[1]?.pressed);
            nitro = updateNitro(nitro, boost && flags.current.started && !finished, FIXED_DT);
            const rotation = body.rotation(); const quat = new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w); const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(quat); const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quat); const currentVelocity = body.linvel(); const velocity = new THREE.Vector3(currentVelocity.x, currentVelocity.y, currentVelocity.z); const forwardSpeed = velocity.dot(forward); const sideSpeed = velocity.dot(right);
            const performanceFactor = applyDurability(vehicle, durability); const grip = weatherGrip(weather, map.surface) * vehicle.grip * (handbrake ? 0.34 : 1); const maxSpeed = performanceFactor.maxSpeed * (nitro.active ? 1.32 : 1);
            if (flags.current.started && !finished) {
              if (throttle > 0) body.applyImpulse({ x: forward.x * vehicle.acceleration * vehicle.mass * FIXED_DT * (nitro.active ? 1.8 : 1), y: 0, z: forward.z * vehicle.acceleration * vehicle.mass * FIXED_DT * (nitro.active ? 1.8 : 1) }, true);
              if (brake > 0 && Math.abs(forwardSpeed) > 0.1) { const amount = Math.min(Math.abs(forwardSpeed), vehicle.brakeForce * FIXED_DT * brake); body.applyImpulse({ x: -forward.x * Math.sign(forwardSpeed) * amount * vehicle.mass, y: 0, z: -forward.z * Math.sign(forwardSpeed) * amount * vehicle.mass }, true); }
              const lateralImpulse = right.clone().multiplyScalar(-sideSpeed * grip * (handbrake ? 0.18 : 0.75) * vehicle.mass * FIXED_DT); body.applyImpulse({ x: lateralImpulse.x, y: 0, z: lateralImpulse.z }, true);
              body.setAngvel({ x: 0, y: steeringYawRate(vehicle, steer, forwardSpeed, handbrake), z: 0 }, true);
              if (Math.abs(forwardSpeed) > maxSpeed) { const target = forward.clone().multiplyScalar(Math.sign(forwardSpeed) * maxSpeed); body.setLinvel({ x: target.x + right.x * sideSpeed * 0.45, y: currentVelocity.y, z: target.z + right.z * sideSpeed * 0.45 }, true); }
            }
            if (flags.current.started) for (const driver of aiDrivers) {
              const parameter = wrapParameter(driver.progress);
              const curvature = routeCurvatureAt(parameter);
              const previewCurvature = routeCurvatureAt(wrapParameter(parameter + 0.025));
              const grip = clamp(weatherGrip(weather, map.surface), 0.35, 1);
              const safeSpeed = Math.sqrt(grip * 8 / Math.max(Math.abs(curvature), 0.001));
              const observation = [
                clamp(curvature * 35, -1, 1),
                driver.speed / 50,
                grip,
                clamp(driver.lateralOffset / 8, -1.5, 1.5),
                clamp(driver.headingError / 0.7, -1.5, 1.5),
                clamp(previewCurvature * 35, -1, 1),
                clamp(safeSpeed / 50, 0, 1.5),
              ];
              const action = aiPolicy ? predictRacingAction(aiPolicy, observation) : getFallbackRacingAction(observation);
              driver.headingError = clamp(driver.headingError + (action.steer * driver.speed / 20 * 0.72 * grip - driver.speed * curvature) * FIXED_DT, -1.6, 1.6);
              driver.lateralOffset += driver.speed * Math.sin(driver.headingError) * FIXED_DT;
              const acceleration = 13 * action.throttle - 25 * action.brake - 0.12 * driver.speed - 0.003 * driver.speed * driver.speed;
              driver.speed = clamp(driver.speed + acceleration * FIXED_DT, 0, driver.maxSpeed);
              if (Math.abs(driver.lateralOffset) > 8) {
                driver.lateralOffset = clamp(driver.lateralOffset, -7.5, 7.5);
                driver.headingError *= 0.25;
                driver.speed *= 0.82;
              }
              driver.progress += Math.max(0, driver.speed * Math.cos(driver.headingError)) * FIXED_DT / routeLength;
              const nextParameter = wrapParameter(driver.progress);
              const aiPoint = route.getPointAt(nextParameter);
              const aiTangent = route.getTangentAt(nextParameter).normalize();
              const side = new THREE.Vector3(-aiTangent.z, 0, aiTangent.x);
              aiPoint.addScaledVector(side, driver.lateralOffset);
              const aiYaw = Math.atan2(-aiTangent.x, -aiTangent.z) - driver.headingError;
              driver.body.setNextKinematicTranslation({ x: aiPoint.x, y: 0.95, z: aiPoint.z });
              driver.body.setNextKinematicRotation({ x: 0, y: Math.sin(aiYaw / 2), z: 0, w: Math.cos(aiYaw / 2) });
            }
            world!.step(eventQueue!); eventQueue!.drainCollisionEvents((handleA, handleB, startedCollision) => { if (!startedCollision) return; const playerHandle = playerCollider.handle; const hitsPlayer = handleA === playerHandle || handleB === playerHandle; if (hitsPlayer) { collisionCount += 1; durability = Math.max(0, durability - 4); } }); accumulator -= FIXED_DT;
          }
          for (const driver of aiDrivers) { const aiPosition = driver.body.translation(); const aiRotation = driver.body.rotation(); driver.visual.root.position.set(aiPosition.x, aiPosition.y - 0.25, aiPosition.z); driver.visual.root.quaternion.set(aiRotation.x, aiRotation.y, aiRotation.z, aiRotation.w); }
          const translation = body.translation(); const rotation = body.rotation(); visual.root.position.set(translation.x, translation.y - 0.25, translation.z); visual.root.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
          const velocity = body.linvel(); const speed = Math.hypot(velocity.x, velocity.z); visual.wheels.forEach((wheel) => { wheel.rotation.x += speed * dt * 0.7; });
          const cameraOffset = cameraMode === 0 ? new THREE.Vector3(0, 6.2, 13) : new THREE.Vector3(0, 2.2, 0.75); const targetCamera = cameraOffset.add(new THREE.Vector3(translation.x, translation.y, translation.z)).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-velocity.x, -velocity.z) * 0.22); camera.position.lerp(targetCamera, 1 - Math.pow(0.001, dt)); camera.lookAt(translation.x, translation.y + (cameraMode === 0 ? 1 : 1.5), translation.z - (cameraMode === 0 ? 2.5 : 5));
          const t = timeOfDay(elapsed); const night = t === 'night' ? 0.42 : t === 'sunset' ? 0.72 : t === 'morning' ? 0.85 : 1; sun.intensity = 3.1 * night; hemisphere.intensity = 2 * night; fog.near = weather === 'fog' ? 30 : weather === 'heavy-rain' ? 55 : 100; fog.far = weather === 'fog' ? 95 : weather === 'heavy-rain' ? 145 : 245; if (weather === 'rain' || weather === 'heavy-rain' || weather === 'sandstorm') {
            particles.visible = true; particles.material.opacity = weather === 'heavy-rain' ? 0.42 : weather === 'sandstorm' ? 0.16 : 0.24; particles.material.color.set(weather === 'sandstorm' ? 0xd5ba91 : 0xcfe0e8);
            const gust = weather === 'sandstorm';
            for (let i = 0; i < 420; i++) {
              const offset = i * 3;
              if (gust) { particlePositions[offset] -= dt * 13; particlePositions[offset + 2] += dt * 3; if (particlePositions[offset] < -80) particlePositions[offset] = 80; }
              else { particlePositions[offset + 1] -= dt * (weather === 'heavy-rain' ? 25 : 16); if (particlePositions[offset + 1] < 0) particlePositions[offset + 1] = 24; }
            }
            particles.geometry.attributes.position.needsUpdate = true;
            const particleAnchor = body.translation(); particles.position.set(particleAnchor.x, 0, particleAnchor.z);
          } else particles.visible = false;
          if (flags.current.started && progress.phase === 'racing') {
            const current = new THREE.Vector3(translation.x, translation.y, translation.z); const targetCheckpoint = checkpoints[progress.nextCheckpoint];
            if (current.distanceTo(targetCheckpoint) < checkpointRadius) { const passedIndex = progress.nextCheckpoint; progress = passCheckpoint(progress, passedIndex, checkpoints.length, raceClockMs); if (progress.phase === 'finished' && !finished) { finished = true; const snap = { speed: 0, lap: laps, totalLaps: laps, time: raceElapsed(progress, raceClockMs), bestLapTime: progress.bestLapTime, durability, nitro: nitro.energy, weather, weatherSeed, collisionCount, position: racePosition(), phase: 'finished' as const }; callbacks.current.onFinish(snap); } else { previousCheckpoint.copy(targetCheckpoint); } }
            let nearestDistance = Number.POSITIVE_INFINITY; for (let sample = 0; sample < 40; sample++) nearestDistance = Math.min(nearestDistance, current.distanceTo(route.getPointAt(sample / 40))); const offTrack = nearestDistance > halfWidth + 15; offTrackTime = offTrack ? offTrackTime + dt : 0;
            if (offTrackTime > 3) { const recover = previousCheckpoint.clone(); body.setTranslation({ x: recover.x, y: 1.25, z: recover.z }, true); const tangentAtCheckpoint = route.getTangentAt(progress.nextCheckpoint === 0 ? 0 : (progress.nextCheckpoint - 1) / checkpoints.length).normalize(); const heading = Math.atan2(-tangentAtCheckpoint.x, -tangentAtCheckpoint.z); body.setRotation(new THREE.Quaternion(0, Math.sin(heading / 2), 0, Math.cos(heading / 2)), true); body.setLinvel({ x: 0, y: 0, z: 0 }, true); offTrackTime = 0; durability = Math.max(0, durability - 8); }
          }
          if (now - lastUi > 110) { lastUi = now; updateSnapshot(progress.phase === 'finished' ? 'finished' : flags.current.started ? 'racing' : 'countdown'); }
        }
        renderer!.render(scene, camera);
      };
      const resize = () => { if (!renderer || !host) return; const width = Math.max(1, host.clientWidth); const height = Math.max(1, host.clientHeight); camera.aspect = width / height; camera.updateProjectionMatrix(); renderer.setSize(width, height, false); };
      resizeObserver = new ResizeObserver(resize); resizeObserver.observe(host); resize(); frame = requestAnimationFrame(animate);
      cleanup.push(() => { cancelAnimationFrame(frame); resizeObserver?.disconnect(); eventQueue?.free(); world?.free(); scene.traverse((object) => { const mesh = object as THREE.Mesh; if (mesh.geometry) mesh.geometry.dispose(); if (mesh.material) { const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]; mats.forEach((material) => material.dispose()); } }); renderer?.dispose(); renderer?.domElement.remove(); });
    };
    void run().catch((error: unknown) => { callbacks.current.onError(error instanceof Error ? error.message : 'The 3D race scene failed to initialize.'); });
    return () => { cancelled = true; cleanup.forEach((fn) => fn()); };
  }, [vehicleId, skinId, mapId, laps, mode, aiCount, difficulty, graphics, inputRef]);
  return <div className="race-canvas" ref={hostRef} aria-label="3D racing scene" />;
}
