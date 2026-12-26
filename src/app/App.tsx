import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import RaceScene, { type DriveInput, type RaceSnapshot } from '../game/RaceScene';
import { VEHICLE_LIST, getVehicle, type VehicleId } from '../core/vehicles';
import { MAPS, type MapId } from '../core/maps';
import { formatTime, type RaceMode } from '../core/race';
import { calculateReward } from '../core/rewards';
import { DEFAULT_SKIN_BY_VEHICLE, SKIN_LOOKS, getSkinLook } from '../core/skins';

 type Screen = 'home' | 'setup' | 'garage' | 'settings' | 'race' | 'results';
const emptyInput = (): DriveInput => ({ throttle: 0, brake: 0, steer: 0, nitro: false, handbrake: false, camera: false });
type GuestPayload = { player: { guestId: string; username: string; selectedSkinId?: string | null; settings?: { graphics?: string; soundEnabled?: boolean } | null } };
type RaceHistoryEntry = { id: string; mode: string; status: string; mapId: string; vehicleId: VehicleId; vehicleSkinId: string | null; laps: number; finishTimeMs: number | null; bestLapMs: number | null; position: number | null; rewardXp: number; rewardRc: number; createdAt: string };
type GarageSkin = { id: string; name: string; category: 'motorcycle' | 'car' | 'bajaj'; vehicleId: string; tier: number; price: number; cosmeticOnly: boolean; owned: boolean };
let guestBootstrap: Promise<GuestPayload> | null = null;
function getGuestId() {
  const key = 'vr1.guest-id'; let id = localStorage.getItem(key);
  if (!id) { id = `guest-${crypto.randomUUID()}`; localStorage.setItem(key, id); }
  return id;
}
function Icon({ children }: { children: string }) { return <span className="icon" aria-hidden="true">{children}</span>; }

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [mode, setMode] = useState<RaceMode>('circuit');
  const [vehicleId, setVehicleId] = useState<VehicleId>('aseli');
  const [skinId, setSkinId] = useState('aseli');
  const [mapId, setMapId] = useState<MapId>('desert');
  const [laps, setLaps] = useState(3);
  const [aiCount, setAiCount] = useState(7);
  const [difficulty, setDifficulty] = useState<'easy' | 'normal' | 'hard' | 'expert'>('normal');
  const [graphics, setGraphics] = useState(() => localStorage.getItem('vr1.graphics') ?? 'medium');
  const [sound, setSound] = useState(() => localStorage.getItem('vr1.sound') !== 'off');
  const [username, setUsername] = useState(() => localStorage.getItem('vr1.username') ?? 'Racer');
  const [guestId, setGuestId] = useState(getGuestId);
  const [started, setStarted] = useState(false);
  const [raceEpoch, setRaceEpoch] = useState(0);
  const [countdown, setCountdown] = useState<number | string>('3');
  const [paused, setPaused] = useState(false);
  const [snapshot, setSnapshot] = useState<RaceSnapshot>({ speed: 0, lap: 1, totalLaps: 3, time: 0, bestLapTime: null, durability: 100, nitro: 100, weather: 'clear', weatherSeed: 0, collisionCount: 0, position: 1, phase: 'countdown' });
  const [finalResult, setFinalResult] = useState<RaceSnapshot | null>(null);
  const [isNewBestLap, setIsNewBestLap] = useState(false);
  const [raceError, setRaceError] = useState<string | null>(null);
  const inputRef = useRef<DriveInput>(emptyInput());
  const selectedVehicle = useMemo(() => getVehicle(vehicleId), [vehicleId]);
  const selectedSkin = useMemo(() => getSkinLook(skinId, vehicleId), [skinId, vehicleId]);
  const selectedMap = useMemo(() => MAPS.find((item) => item.id === mapId) ?? MAPS[0], [mapId]);
  const [soundReady, setSoundReady] = useState(false);
  const [guestReady, setGuestReady] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<'connecting' | 'connected' | 'saving' | 'offline'>('connecting');
  const [raceSaveStatus, setRaceSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'offline'>('idle');
  const [raceReviewPending, setRaceReviewPending] = useState(false);
  const [serverRewards, setServerRewards] = useState<{ xp: number; rc: number } | null>(null);
  const [savedBalance, setSavedBalance] = useState<number | null>(null);
  const [raceHistory, setRaceHistory] = useState<RaceHistoryEntry[]>([]);
  const [historyStatus, setHistoryStatus] = useState<'idle' | 'loading' | 'loaded' | 'offline'>('idle');
  const [garageSkins, setGarageSkins] = useState<GarageSkin[]>([]);
  const [garageBalance, setGarageBalance] = useState<number | null>(null);
  const [garageStatus, setGarageStatus] = useState<'idle' | 'loading' | 'ready' | 'offline'>('idle');
  const [garageNotice, setGarageNotice] = useState<string | null>(null);
  const [purchasingSkin, setPurchasingSkin] = useState<string | null>(null);
  const raceIdRef = useRef('');

  useEffect(() => { localStorage.setItem('vr1.graphics', graphics); }, [graphics]);
  useEffect(() => { localStorage.setItem('vr1.sound', sound ? 'on' : 'off'); }, [sound]);
  useEffect(() => { localStorage.setItem('vr1.username', username.slice(0, 18)); }, [username]);
  useEffect(() => {
    let active = true;
    if (!guestBootstrap) {
      const request = fetch('/api/guest', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' })
        .then(async (response) => { if (!response.ok) throw new Error('Guest API unavailable'); return response.json() as Promise<GuestPayload>; });
      guestBootstrap = request;
      void request.catch(() => { if (guestBootstrap === request) guestBootstrap = null; });
    }
    void guestBootstrap.then(({ player }) => {
      if (!active) return;
      localStorage.setItem('vr1.guest-id', player.guestId);
      localStorage.setItem('vr1.username', player.username);
      setGuestId(player.guestId);
      setUsername(player.username);
      if (player.selectedSkinId && SKIN_LOOKS[player.selectedSkinId]) {
        setSkinId(player.selectedSkinId);
        setVehicleId(SKIN_LOOKS[player.selectedSkinId].defaultVehicleId);
      }
      if (player.settings?.graphics) setGraphics(player.settings.graphics);
      if (typeof player.settings?.soundEnabled === 'boolean') setSound(player.settings.soundEnabled);
      setCloudStatus('connected');
      setGuestReady(true);
    }).catch(() => {
      if (!active) return;
      setCloudStatus('offline');
      setGuestReady(false);
    });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (screen !== 'garage' || !guestReady) return;
    let active = true;
    setGarageStatus('loading');
    setGarageNotice(null);
    void fetch('/api/garage', { credentials: 'same-origin' })
      .then(async (response) => { if (!response.ok) throw new Error('Garage service is unavailable'); return response.json() as Promise<{ balance: number; skins: GarageSkin[] }>; })
      .then((data) => { if (active) { setGarageSkins(data.skins); setGarageBalance(data.balance); setGarageStatus('ready'); } })
      .catch(() => { if (active) setGarageStatus('offline'); });
    return () => { active = false; };
  }, [screen, guestReady]);

  const selectVehicle = useCallback((nextVehicleId: VehicleId) => { setVehicleId(nextVehicleId); setSkinId(DEFAULT_SKIN_BY_VEHICLE[nextVehicleId]); }, []);
  const equipSkin = useCallback((skin: GarageSkin) => {
    if (!skin.owned) return;
    const nextVehicleId: VehicleId = skin.category === 'motorcycle' ? 'supra-bapak' : skin.category === 'car' ? 'aseli' : 'bajaj-sultan';
    setVehicleId(nextVehicleId); setSkinId(skin.id); setGarageNotice(`${skin.name} equipped for your next race.`);
  }, []);

  const purchaseSkin = useCallback(async (skinId: string) => {
    if (purchasingSkin) return;
    setPurchasingSkin(skinId);
    setGarageNotice(null);
    try {
      const response = await fetch('/api/garage', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skinId }),
      });
      const data = await response.json() as { error?: string; balance?: number; alreadyOwned?: boolean };
      if (response.status === 409) { setGarageNotice('Not enough Racing Credits to unlock this skin.'); return; }
      if (!response.ok) throw new Error(data.error ?? 'Skin purchase failed');
      const refresh = await fetch('/api/garage', { credentials: 'same-origin' });
      if (!refresh.ok) throw new Error('Skin unlocked, but the garage could not refresh.');
      const inventory = await refresh.json() as { balance: number; skins: GarageSkin[] };
      setGarageSkins(inventory.skins);
      setGarageBalance(inventory.balance);
      setGarageNotice(data.alreadyOwned ? 'This skin is already in your collection.' : 'Skin unlocked and saved to Neon.');
    } catch { setGarageNotice('Garage update failed. Check the Neon connection and try again.'); }
    finally { setPurchasingSkin(null); }
  }, [purchasingSkin]);

  useEffect(() => {
    if (screen !== 'settings' || !guestReady) return;
    let active = true;
    setHistoryStatus('loading');
    void fetch('/api/races/history?limit=8', { credentials: 'same-origin' })
      .then(async (response) => { if (!response.ok) throw new Error('Race history is unavailable'); return response.json() as Promise<{ races: RaceHistoryEntry[] }>; })
      .then((data) => { if (active) { setRaceHistory(data.races); setHistoryStatus('loaded'); } })
      .catch(() => { if (active) setHistoryStatus('offline'); });
    return () => { active = false; };
  }, [screen, guestReady]);

  useEffect(() => {
    if (!guestReady) return;
    const safeName = username.trim();
    if (safeName.length < 2 || safeName.length > 18) return;
    const timeout = window.setTimeout(async () => {
      setCloudStatus('saving');
      try {
        const response = await fetch('/api/guest', {
          method: 'PATCH', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: safeName, selectedSkinId: skinId, settings: { graphics, soundEnabled: sound } }),
        });
        if (!response.ok) throw new Error('Cloud profile update failed');
        setCloudStatus('connected');
      } catch { setCloudStatus('offline'); }
    }, 500);
    return () => window.clearTimeout(timeout);
  }, [username, graphics, sound, skinId, guestReady]);
  useEffect(() => {
    if (screen !== 'race') return;
    let n = 3; setStarted(false); setPaused(false); setCountdown('3');
    const id = window.setInterval(() => { n -= 1; if (n > 0) setCountdown(String(n)); else if (n === 0) setCountdown('GO'); else { window.clearInterval(id); setCountdown(''); setStarted(true); } }, 900);
    return () => window.clearInterval(id);
  }, [screen, raceEpoch]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && screen === 'race') setPaused((value) => !value); };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [screen]);

  const startRace = useCallback((nextMode: RaceMode = mode) => { setRaceError(null); setStarted(false); setCountdown('3'); setPaused(false); setRaceEpoch((value) => value + 1); setMode(nextMode); setFinalResult(null); setSnapshot({ speed: 0, lap: 1, totalLaps: laps, time: 0, bestLapTime: null, durability: 100, nitro: 100, weather: 'clear', weatherSeed: 0, collisionCount: 0, position: 1, phase: 'countdown' }); inputRef.current = emptyInput(); raceIdRef.current = crypto.randomUUID(); setRaceSaveStatus('idle'); setRaceReviewPending(false); setServerRewards(null); setSavedBalance(null); setScreen('race'); }, [laps, mode]);
  const finishRace = useCallback((result: RaceSnapshot) => {
    const key = `vr1.best.${mapId}.${vehicleId}.${mode}`;
    const previous = Number(localStorage.getItem(key) ?? 0);
    const isRecord = result.bestLapTime !== null && (!previous || result.bestLapTime < previous);
    if (isRecord && result.bestLapTime !== null) localStorage.setItem(key, String(result.bestLapTime));
    setIsNewBestLap(isRecord); setFinalResult(result); setPaused(false); setScreen('results');
    setRaceSaveStatus('saving');
    void fetch('/api/races/submit', {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        raceId: raceIdRef.current || crypto.randomUUID(), mode, mapId, vehicleId,
        laps: result.totalLaps, aiCount: mode === 'circuit' ? aiCount : 0, difficulty, vehicleSkinId: skinId,
        durationMs: Math.round(result.time * 1000), bestLapMs: result.bestLapTime,
        position: mode === 'time-trial' ? 1 : result.position, collisionCount: result.collisionCount,
        weather: result.weather, weatherSeed: result.weatherSeed,
      }),
    }).then(async (response) => {
      if (!response.ok) throw new Error('Race result could not be saved');
      return response.json() as Promise<{ rewards?: { xp: number; rc: number }; balance?: number; personalBest?: boolean | null; status?: 'PENDING' | 'VALID' | 'INVALID' }>;
    }).then((data) => {
      setServerRewards(data.rewards ?? null);
      setRaceReviewPending(data.status === 'PENDING');
      if (typeof data.personalBest === 'boolean') setIsNewBestLap(data.personalBest);
      setSavedBalance(typeof data.balance === 'number' ? data.balance : null);
      setRaceSaveStatus('saved');
    }).catch(() => setRaceSaveStatus('offline'));
  }, [mapId, vehicleId, skinId, mode, aiCount, difficulty]);
  const updateControl = (control: keyof DriveInput, value: number | boolean) => { inputRef.current = { ...inputRef.current, [control]: value }; };
  const releaseControl = (control: keyof DriveInput) => { inputRef.current = { ...inputRef.current, [control]: control === 'nitro' || control === 'handbrake' || control === 'camera' ? false : 0 }; };
  const unlockAudio = () => { if (sound && !soundReady) { const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (AudioContextClass) void new AudioContextClass().resume(); setSoundReady(true); } };
  const previewRewards = finalResult ? calculateReward({ position: finalResult.position, bestLap: isNewBestLap, cleanRace: false, finished: true }) : { xp: 0, rc: 0 };
  const rewards = serverRewards ?? previewRewards;

  return <main className="app-shell" onPointerDown={unlockAudio}>
    <header className="topbar">
      <button className="brand-lockup" onClick={() => { setScreen('home'); setPaused(false); }} aria-label="Vehicle Racing 1 home"><span className="brand-mark">V<span>R</span></span><span className="brand-copy"><strong>VEHICLE RACING <em>1</em></strong><small>DRIVE YOUR OWN LINE</small></span></button>
      <div className="topbar-center"><span className="live-dot" /> <span>EARLY ACCESS</span><i /> <span>BUILD 0.2.0</span></div>
      <div className="profile-chip"><span className="avatar">{username.slice(0, 1).toUpperCase()}</span><span><strong>{username}</strong><small>GUEST DRIVER</small></span><button className="icon-button" onClick={() => setScreen('settings')} aria-label="Settings"><Icon>⚙</Icon></button></div>
    </header>

    {screen === 'home' && <section className="home-screen">
      <div className="hero-backdrop"><div className="hero-grid" /><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><div className="hero-streak streak-one" /><div className="hero-streak streak-two" /></div>
      <div className="home-content">
        <div className="eyebrow"><span /> BROWSER RACING EXPERIENCE <span className="eyebrow-line" /></div>
        <h1>OWN THE<br /><span>APEX.</span></h1>
        <p className="hero-copy">Three wheels? Two? Four? Every ride has a story.<br />Pick your machine and make the track yours.</p>
        <div className="home-actions"><button className="primary-button" onClick={() => setScreen('setup')}>START YOUR ENGINE <Icon>↗</Icon></button><button className="secondary-button" onClick={() => setScreen('garage')}>EXPLORE GARAGE</button></div>
        <div className="home-specs"><div><strong>03</strong><span>VEHICLE CLASSES</span></div><i /><div><strong>04</strong><span>RACE ENVIRONMENTS</span></div><i /><div><strong>06</strong><span>WEATHER CONDITIONS</span></div></div>
      </div>
      <div className="hero-vehicle"><div className="vehicle-ghost"/><div className="hero-car-shape"><div className="car-roof"/><div className="car-window"/><div className="car-hood"/><div className="car-body-line"/><div className="car-wheel wheel-left"/><div className="car-wheel wheel-right"/><div className="car-light"/></div><div className="hero-caption"><span>01 / 03</span><i /> <strong>THE MACHINE IS YOURS</strong></div></div>
      <div className="home-footer"><span>© 2026 VEHICLE RACING 1</span><span>BUILT FOR THE OPEN ROAD</span><button onClick={() => setScreen('settings')}>SETTINGS <Icon>↗</Icon></button></div>
    </section>}

    {screen === 'setup' && <section className="page-screen setup-screen">
      <div className="page-heading"><div><div className="eyebrow"><span /> RACE CONFIGURATION</div><h2>SET YOUR <em>LINE.</em></h2><p>Configure your ride. Choose your route. Own the result.</p></div><button className="back-link" onClick={() => setScreen('home')}>← BACK TO MENU</button></div>
      <div className="setup-grid">
        <div className="setup-main">
          <section className="panel mode-panel"><div className="panel-heading"><span>01</span><div><h3>RACE FORMAT</h3><p>Choose how you want to compete.</p></div></div><div className="mode-options">
            <button className={`mode-card ${mode === 'circuit' ? 'selected' : ''}`} onClick={() => setMode('circuit')}><span className="mode-icon">◉</span><span><strong>CIRCUIT RACE</strong><small>Race opponents. First to the line wins.</small></span><i>{mode === 'circuit' ? '●' : '○'}</i></button>
            <button className={`mode-card ${mode === 'time-trial' ? 'selected' : ''}`} onClick={() => setMode('time-trial')}><span className="mode-icon">◷</span><span><strong>TIME TRIAL</strong><small>Chase your best lap. Beat the clock.</small></span><i>{mode === 'time-trial' ? '●' : '○'}</i></button>
          </div><div className="multiplayer-notice"><span>ONLINE MULTIPLAYER</span><strong>NOT ENABLED IN THIS BUILD</strong><small>Room system, Redis coordination, reconnect and 2–8 player load tests are still pending.</small></div>{mode === 'circuit' && <><div className="laps-row"><span>RACE DISTANCE</span><div>{[1, 3, 5, 10].map((number) => <button key={number} className={laps === number ? 'active' : ''} onClick={() => setLaps(number)}>{number} LAPS</button>)}</div></div><div className="ai-setup-row"><label><span>AI OPPONENTS</span><select value={aiCount} onChange={(event) => setAiCount(Number(event.target.value))}>{Array.from({ length: 11 }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count} DRIVERS</option>)}</select></label><label><span>AI DIFFICULTY</span><select value={difficulty} onChange={(event) => setDifficulty(event.target.value as typeof difficulty)}>{['easy', 'normal', 'hard', 'expert'].map((value) => <option key={value} value={value}>{value.toUpperCase()}</option>)}</select></label></div></>}</section>
          <section className="panel vehicle-panel"><div className="panel-heading"><span>02</span><div><h3>CHOOSE YOUR MACHINE</h3><p>Every category drives different. Find your feel.</p></div><button className="text-link" onClick={() => setScreen('garage')}>FULL GARAGE ↗</button></div><div className="vehicle-options">{VEHICLE_LIST.map((vehicle, index) => <button className={`vehicle-card ${vehicleId === vehicle.id ? 'selected' : ''}`} key={vehicle.id} onClick={() => selectVehicle(vehicle.id as VehicleId)}><span className={`vehicle-art art-${vehicle.category}`}><i/><b/><small>{index + 1}</small></span><span className="vehicle-info"><strong>{vehicle.name}</strong><small>{vehicle.category.toUpperCase()}</small><span className="mini-stat"><i style={{ width: `${vehicle.stats.speed}%` }} /></span></span><span className="vehicle-check">{vehicleId === vehicle.id ? '✓' : '＋'}</span></button>)}</div></section>
          <section className="panel map-panel"><div className="panel-heading"><span>03</span><div><h3>SELECT YOUR ROUTE</h3><p>Four environments. Four different challenges.</p></div></div><div className="map-options">{MAPS.map((map, index) => <button key={map.id} className={`map-card map-${map.id} ${mapId === map.id ? 'selected' : ''}`} onClick={() => setMapId(map.id)}><span className="map-number">0{index + 1}</span><span className="map-illustration"><i/><b/><em/></span><span className="map-details"><strong>{map.name}</strong><small>{map.subtitle}</small></span><span className="map-check">{mapId === map.id ? '✓' : '＋'}</span></button>)}</div></section>
        </div>
        <aside className="setup-summary"><div className="summary-top"><span>RACE SUMMARY</span><span className="summary-status">READY</span></div><div className="summary-vehicle"><span className={`summary-vehicle-art art-${selectedVehicle.category}`}><i/><b/></span><span><small>EQUIPPED SKIN</small><strong>{selectedSkin.name}</strong><em>{selectedVehicle.category.toUpperCase()}</em></span></div><div className="summary-divider"/><div className="summary-line"><span>FORMAT</span><strong>{mode === 'circuit' ? 'Circuit Race' : 'Time Trial'}</strong></div><div className="summary-line"><span>ENVIRONMENT</span><strong>{selectedMap.name}</strong></div><div className="summary-line"><span>DISTANCE</span><strong>{mode === 'circuit' ? `${laps} Laps` : '3 Laps'}</strong></div>{mode === 'circuit' && <div className="summary-line"><span>OPPONENTS</span><strong>{aiCount} AI · {difficulty}</strong></div>}<div className="summary-line"><span>WEATHER</span><strong>Random Dynamic</strong></div><div className="summary-line"><span>TIME</span><strong>Dynamic Day / Night</strong></div><div className="summary-divider"/><div className="summary-stats"><span>VEHICLE PERFORMANCE</span>{Object.entries({ SPEED: selectedVehicle.stats.speed, GRIP: selectedVehicle.stats.agility, STABILITY: selectedVehicle.stats.stability }).map(([name, value]) => <div key={name}><small>{name}</small><i><b style={{ width: `${value}%` }} /></i><strong>{value}</strong></div>)}</div><button className="primary-button start-race" onClick={() => startRace(mode)}>LET'S RACE <Icon>↗</Icon></button><p className="summary-note">No account needed. Your guest profile stays on this browser.</p></aside>
      </div>
    </section>}

    {screen === 'garage' && <section className="page-screen"><div className="page-heading"><div><div className="eyebrow"><span /> THE WORKSHOP</div><h2>THE <em>GARAGE.</em></h2><p>Three different machines. Three different ways to attack the track.</p></div><button className="back-link" onClick={() => setScreen('setup')}>← BACK TO RACE SETUP</button></div><div className="garage-grid">{VEHICLE_LIST.map((vehicle) => <button key={vehicle.id} className={`garage-card ${vehicleId === vehicle.id ? 'selected' : ''}`} onClick={() => selectVehicle(vehicle.id as VehicleId)}><div className={`garage-machine art-${vehicle.category}`}><i/><b/><em/></div><div className="garage-title"><span><strong>{vehicle.name}</strong><small>{vehicle.category.toUpperCase()} · STARTER</small></span><span className="garage-selected">{vehicleId === vehicle.id ? 'SELECTED' : 'SELECT'}</span></div><div className="garage-stats">{Object.entries(vehicle.stats).map(([name, value]) => <div key={name}><span>{name}</span><i><b style={{ width: `${value}%` }} /></i><strong>{value}</strong></div>)}</div></button>)}</div><section className="garage-collection panel"><div className="collection-heading"><div><h3>SKIN COLLECTION</h3><p>15 cosmetic skins · ownership and Racing Credits sync with Neon.</p></div><div className="collection-balance"><small>RACING CREDITS</small><strong>{garageBalance === null ? '—' : `${garageBalance.toLocaleString()} RC`}</strong></div></div>{garageStatus === 'idle' ? <p className="history-empty">Connect a Neon Guest session to load your saved collection.</p> : garageStatus === 'loading' ? <p className="history-empty">Loading your Neon garage…</p> : garageStatus === 'offline' ? <p className="history-empty">Cannot load the skin catalogue. Check the Neon connection and database seed.</p> : garageSkins.length === 0 ? <p className="history-empty">The skin catalogue is empty. Run the database seed on this Neon branch.</p> : <>{(['motorcycle', 'car', 'bajaj'] as const).map((category) => <div className="skin-category" key={category}><h4>{category === 'motorcycle' ? 'MOTOR' : category === 'car' ? 'MOBIL' : 'BAJAJ'}</h4><div className="skin-grid">{garageSkins.filter((skin) => skin.category === category).map((skin) => <article className={`skin-card ${skin.owned ? 'owned' : ''} ${skinId === skin.id ? 'selected' : ''}`} key={skin.id}><div className={`skin-card-art art-${skin.category}`} style={{ background: `linear-gradient(135deg, #${(SKIN_LOOKS[skin.id]?.color ?? 0x44505a).toString(16).padStart(6, '0')}, #111921)` }}><span>TIER {skin.tier}</span><strong>{skin.name.slice(0, 1)}</strong></div><div className="skin-card-copy"><strong>{skin.name}</strong><small>{skin.cosmeticOnly ? 'COSMETIC ONLY' : 'VEHICLE VARIANT'}</small></div><div className="skin-card-action"><span>{skin.owned ? (skinId === skin.id ? 'EQUIPPED' : 'OWNED') : `${skin.price.toLocaleString()} RC`}</span><button disabled={purchasingSkin !== null || (skin.owned ? skinId === skin.id : garageBalance === null || garageBalance < skin.price)} onClick={() => skin.owned ? equipSkin(skin) : void purchaseSkin(skin.id)}>{skin.owned ? skinId === skin.id ? 'EQUIPPED' : 'EQUIP' : purchasingSkin === skin.id ? 'SAVING…' : garageBalance !== null && garageBalance < skin.price ? 'NEED RC' : 'UNLOCK'}</button></div></article>)}</div></div>)}</>}{garageNotice && <p className="garage-notice" role="status">{garageNotice}</p>}<p className="garage-footnote">Race summaries from this prototype remain pending validation, so they do not currently award Racing Credits. Starter skins are available immediately; paid unlocks activate when a verified reward flow is enabled.</p></section></section>}

    {screen === 'settings' && <section className="page-screen settings-screen"><div className="page-heading"><div><div className="eyebrow"><span /> DRIVER PREFERENCES</div><h2>MAKE IT <em>YOURS.</em></h2><p>Guest profile and preferences sync to Neon when the database is connected.</p></div><button className="back-link" onClick={() => setScreen('home')}>← BACK TO MENU</button></div><div className="settings-panel panel"><div className="settings-group"><div><h3>PLAYER PROFILE</h3><p>Your local guest identity. No sign-in required.</p></div><label className="setting-field"><span>DISPLAY NAME</span><input value={username} maxLength={18} onChange={(event) => setUsername(event.target.value.replace(/[\u0000-\u001f<>]/g, '').slice(0, 18))} onBlur={() => setUsername((value) => value.trim().slice(0, 18))} /></label><div className="guest-id"><span>GUEST ID</span><code>{guestId.slice(0, 21)}…</code></div><div className="cloud-save-status"><span className={`cloud-indicator ${cloudStatus}`} /> <strong>{cloudStatus === 'connected' ? 'NEON CLOUD SAVE CONNECTED' : cloudStatus === 'saving' ? 'SYNCING TO NEON…' : cloudStatus === 'connecting' ? 'CONNECTING TO NEON…' : 'LOCAL MODE · CLOUD SAVE OFFLINE'}</strong></div><p className="warning-note">This is a guest-only profile. Clearing browser cookies/site data or switching devices can remove access to it. Keep this browser data to retain access.</p></div><div className="settings-group history-group"><div><h3>RECENT RACES</h3><p>Race summaries stored in your Neon profile.</p></div><div className="history-list">{historyStatus === 'idle' ? <p className="history-empty">Connect your Neon Guest profile to load cloud race history.</p> : historyStatus === 'loading' ? <p className="history-empty">Loading race history…</p> : historyStatus === 'offline' ? <p className="history-empty">Race history is unavailable while Neon is offline.</p> : raceHistory.length === 0 ? <p className="history-empty">No saved races yet. Complete a race to create your first history entry.</p> : raceHistory.map((race) => <article className="history-item" key={race.id}><div><strong>{race.mapId.toUpperCase()} · {getSkinLook(race.vehicleSkinId ?? race.vehicleId, race.vehicleId).name.toUpperCase()}</strong><small>{race.mode === 'TIME_TRIAL' ? 'TIME TRIAL' : 'CIRCUIT'} · {race.laps} LAP{race.laps === 1 ? '' : 'S'} · {new Date(race.createdAt).toLocaleString()}</small></div><div className="history-result"><strong>{race.finishTimeMs === null ? '—' : formatTime(race.finishTimeMs / 1000)}</strong><span>{race.status}</span></div></article>)}</div></div><div className="settings-group"><div><h3>GRAPHICS</h3><p>Choose a visual quality preset.</p></div><div className="segmented">{['low', 'medium', 'high'].map((value) => <button key={value} className={graphics === value ? 'active' : ''} onClick={() => setGraphics(value)}>{value.toUpperCase()}</button>)}</div></div><div className="settings-group"><div><h3>AUDIO</h3><p>Enable browser audio after your first interaction.</p></div><button className={`toggle ${sound ? 'on' : ''}`} onClick={() => setSound(!sound)}><i/>{sound ? 'ON' : 'OFF'}</button></div></div></section>}

    {screen === 'race' && <section className="race-screen">
      <RaceScene key={raceEpoch} vehicleId={vehicleId} skinId={skinId} mapId={mapId} laps={mode === 'circuit' ? laps : 3} mode={mode} aiCount={aiCount} difficulty={difficulty} graphics={graphics} started={started} paused={paused} inputRef={inputRef} onUpdate={setSnapshot} onFinish={finishRace} onPause={() => setPaused((value) => !value)} onError={setRaceError} />
      <div className="race-top-hud"><div className="race-event"><span className="race-badge">VR1</span><span><strong>{selectedMap.name}</strong><small>{mode === 'circuit' ? 'CIRCUIT RACE' : 'TIME TRIAL'} · {username.toUpperCase()}</small></span></div><div className="race-lap"><strong>{String(snapshot.lap).padStart(2, '0')}<small> / {String(snapshot.totalLaps).padStart(2, '0')}</small></strong><span>LAP</span></div><div className="race-weather"><span className="weather-glyph">{snapshot.weather === 'rain' || snapshot.weather === 'heavy-rain' ? '☂' : snapshot.weather === 'fog' ? '≋' : snapshot.weather === 'sandstorm' ? '〰' : '◌'}</span><span><strong>{snapshot.weather.replace('-', ' ').toUpperCase()}</strong><small>DYNAMIC CONDITIONS</small></span><button className="pause-button" onClick={() => setPaused(true)} aria-label="Pause race">Ⅱ</button></div></div>
      <div className="race-bottom-hud"><div className="vehicle-state"><div><span>DURABILITY</span><strong>{Math.round(snapshot.durability)}%</strong></div><i><b className={snapshot.durability < 30 ? 'danger' : ''} style={{ width: `${snapshot.durability}%` }}/></i><div className="nitro-label"><span>NITRO</span><strong>{Math.round(snapshot.nitro)}%</strong></div><i><b className="nitro-fill" style={{ width: `${snapshot.nitro}%` }}/></i></div><div className="speedometer"><strong>{Math.round(snapshot.speed)}</strong><span>KM/H</span><small>{selectedSkin.name.toUpperCase()}</small></div><div className="race-time"><small>RACE TIME</small><strong>{formatTime(snapshot.time)}</strong><span>POSITION <b>{String(snapshot.position).padStart(2, '0')} / {String((mode === 'circuit' ? aiCount : 0) + 1).padStart(2, '0')}</b></span></div></div>
      <div className="touch-controls"><div className="steer-controls"><button onPointerDown={() => updateControl('steer', -1)} onPointerUp={() => releaseControl('steer')} onPointerLeave={() => releaseControl('steer')}>←</button><button onPointerDown={() => updateControl('steer', 1)} onPointerUp={() => releaseControl('steer')} onPointerLeave={() => releaseControl('steer')}>→</button></div><div className="drive-controls"><button className="camera-control" onClick={() => { updateControl('camera', true); window.setTimeout(() => releaseControl('camera'), 120); }}>CAM</button><button className="handbrake-control" onPointerDown={() => updateControl('handbrake', true)} onPointerUp={() => releaseControl('handbrake')} onPointerLeave={() => releaseControl('handbrake')}>E-BRK</button><button className="nitro-control" onPointerDown={() => updateControl('nitro', true)} onPointerUp={() => releaseControl('nitro')} onPointerLeave={() => releaseControl('nitro')}>N₂O</button><button className="brake-control" onPointerDown={() => updateControl('brake', 1)} onPointerUp={() => releaseControl('brake')} onPointerLeave={() => releaseControl('brake')}>BRAKE</button><button className="throttle-control" onPointerDown={() => updateControl('throttle', 1)} onPointerUp={() => releaseControl('throttle')} onPointerLeave={() => releaseControl('throttle')}>GAS</button></div></div>
      {countdown && !started && <div className="countdown-overlay"><span>GET READY</span><strong>{countdown}</strong></div>}
      {raceError && <div className="pause-overlay"><div className="pause-card"><span className="eyebrow">RACE INITIALIZATION FAILED</span><h2>CAN'T LOAD THE <em>TRACK.</em></h2><p className="warning-note">{raceError}</p><button className="primary-button" onClick={() => { setRaceError(null); setScreen('setup'); }}>BACK TO SETUP</button></div></div>}
      {paused && <div className="pause-overlay"><div className="pause-card"><span className="eyebrow">RACE PAUSED</span><h2>TAKE A <em>BREATHER.</em></h2><button className="primary-button" onClick={() => setPaused(false)}>RESUME RACE <Icon>↗</Icon></button><button className="secondary-button" onClick={() => startRace(mode)}>RESTART RACE</button><button className="secondary-button" onClick={() => { setPaused(false); setScreen('settings'); }}>SETTINGS</button><button className="back-link" onClick={() => { setPaused(false); setScreen('home'); }}>RETURN TO MENU</button></div></div>}
    </section>}

    {screen === 'results' && finalResult && <section className="page-screen results-screen"><div className="result-kicker">RACE COMPLETE · {selectedMap.name.toUpperCase()}</div><h2>YOU MADE IT<br /><em>TO THE LINE.</em></h2><div className="result-panel panel"><div className="result-position"><small>FINISH POSITION</small><strong>{String(finalResult.position).padStart(2, '0')}<span>{finalResult.position === 1 ? 'ST' : finalResult.position === 2 ? 'ND' : finalResult.position === 3 ? 'RD' : 'TH'}</span></strong><em>{finalResult.position === 1 ? 'FIRST PLACE' : 'FINISHED'}</em></div><div className="result-data"><div><span>RACE TIME</span><strong>{formatTime(finalResult.time)}</strong></div><div><span>VEHICLE</span><strong>{selectedSkin.name}</strong></div><div><span>REMAINING DURABILITY</span><strong>{Math.round(finalResult.durability)}%</strong></div><div><span>BEST LAP</span><strong>{finalResult.bestLapTime === null ? '--:--.---' : formatTime(finalResult.bestLapTime / 1000)}</strong></div></div><div className="reward-strip"><div><span>LOCAL BEST</span><strong>{isNewBestLap ? 'NEW RECORD' : '—'}</strong></div><div><span>XP EARNED</span><strong>+{rewards.xp}</strong></div><div><span>RACING CREDITS</span><strong>+{rewards.rc} RC</strong></div><small className={`race-save-note ${raceSaveStatus}`}>{raceSaveStatus === 'saved' && raceReviewPending ? 'Race summary saved to Neon as PENDING. This build cannot verify client-reported race telemetry, so no XP or RC is granted.' : raceSaveStatus === 'saved' ? `Saved to Neon · ${savedBalance === null ? 'Profile updated' : `${savedBalance.toLocaleString()} RC balance`}.` : raceSaveStatus === 'saving' ? 'Saving race summary to Neon… local rewards are only a preview.' : raceSaveStatus === 'offline' ? 'Not saved to Neon. Values shown are a local preview only.' : 'Race rewards are calculated after finishing.'} {raceSaveStatus === 'saved' && raceReviewPending ? '' : raceSaveStatus === 'saved' ? '' : 'Local preview is not added to your cloud balance.'}</small></div></div><div className="result-actions"><button className="primary-button" onClick={() => startRace(mode)}>RACE AGAIN <Icon>↗</Icon></button><button className="secondary-button" onClick={() => setScreen('setup')}>CHANGE SETUP</button><button className="back-link" onClick={() => setScreen('home')}>MAIN MENU</button></div></section>}

    {screen !== 'race' && <footer className="global-footer"><span>VEHICLE RACING 1 <i>·</i> PROTOTYPE 0.2.0</span><span>{cloudStatus === 'connected' ? 'NEON CLOUD ONLINE' : cloudStatus === 'saving' ? 'SYNCING PROFILE' : cloudStatus === 'connecting' ? 'CONNECTING TO NEON' : 'LOCAL MODE'} <i className={`footer-dot ${cloudStatus}`}/></span></footer>}
  </main>;
}
