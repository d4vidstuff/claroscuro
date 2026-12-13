/**
 * Sonidos de Claroscuro: muestras CC0 (Kenney y OpenGameArt) procesadas para el juego
 * (ver public/sfx/CREDITOS.md). Se cargan una vez y se reproducen con Web Audio.
 */

let ctx: AudioContext | null = null;
let master: GainNode;
let muted = localStorage.getItem('cs-muted') === '1';
const listeners = new Set<() => void>();
/** nombre → variantes cargadas (índice 0..n-1) y su ganancia de nivelación. */
const buffers = new Map<string, (AudioBuffer | undefined)[]>();
let levels: Record<string, number[]> = {};
const lastPick = new Map<string, number>();
let loading: Promise<void> | null = null;

/** Volumen relativo de cada sonido, para que ninguno tape a los demás. */
const SOUNDS: Record<string, number> = {
  click: 0.5, tick: 0.45, question: 0.6, ink: 0.55, swish: 0.6, pase: 0.8, flip: 0.7,
  draw_claro: 0.85, draw_penumbra: 0.9, draw_oscuro: 1, done_claro: 0.8, done_penumbra: 0.85, done_oscuro: 1,
  reject: 0.75, luz: 0.9, magic: 0.85, sneak: 0.7, whip: 0.85, switch_off: 0.8, coin_spin: 0.9, coin_win: 0.8,
  coin_lose: 0.8, score: 0.8, score_neg: 0.7, doorbell: 0.75, stamp: 0.8, ruleta_result: 0.8, ruleta_roll: 0.35,
  unlock: 1, win: 0.95, deseo: 0.85, heartbeat: 0.9, drone: 0.7,
};

function ac(): AudioContext {
  if (ctx) return ctx;
  ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12; comp.ratio.value = 8; comp.attack.value = 0.003; comp.release.value = 0.25;
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(comp).connect(ctx.destination);
  return ctx;
}

const base = () => import.meta.env.BASE_URL || '/';

async function loadOne(name: string, i: number) {
  try {
    const res = await fetch(`${base()}sfx/${name}_${i + 1}.mp3`);
    const buf = await ac().decodeAudioData(await res.arrayBuffer());
    const arr = buffers.get(name) ?? [];
    arr[i] = buf;
    buffers.set(name, arr);
  } catch { /* si una variante no carga, se usan las otras */ }
}

/**
 * Descarga los sonidos: primero una versión de cada uno (para que todo suene enseguida)
 * y después, de a poco, el resto de las variantes.
 */
export function preloadSounds(): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    try { levels = await (await fetch(`${base()}sfx/manifest.json`)).json(); } catch { levels = {}; }
    const names = Object.keys(SOUNDS);
    await Promise.all(names.map((n) => loadOne(n, 0)));
    for (const n of names) {
      const count = levels[n]?.length ?? 1;
      for (let i = 1; i < count; i++) await loadOne(n, i);
    }
  })();
  return loading;
}

/** Los navegadores solo dejan sonar después de un toque del usuario. */
export function unlockAudio() {
  const c = ac();
  if (c.state === 'suspended') c.resume();
  preloadSounds();
}

export const isMuted = () => muted;
export function setMuted(v: boolean) {
  muted = v;
  localStorage.setItem('cs-muted', v ? '1' : '0');
  if (ctx) master.gain.setTargetAtTime(v ? 0 : 0.9, ctx.currentTime, 0.05);
  listeners.forEach((f) => f());
}
export function onMuteChange(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }

/** Reproduce un sonido. `delay` en milisegundos, `rate` cambia velocidad y tono. */
/** Elige una variante al azar, sin repetir la última que sonó. */
function pickVariant(name: string): number | null {
  const arr = buffers.get(name);
  if (!arr) return null;
  const ready = arr.map((b, i) => (b ? i : -1)).filter((i) => i >= 0);
  if (!ready.length) return null;
  const last = lastPick.get(name);
  const pool = ready.length > 1 ? ready.filter((i) => i !== last) : ready;
  const i = pool[Math.floor(Math.random() * pool.length)];
  lastPick.set(name, i);
  return i;
}

function play(name: string, o: { delay?: number; gain?: number; rate?: number; pan?: number } = {}): { src: AudioBufferSourceNode; gain: GainNode } | null {
  if (muted || !ctx || ctx.state !== 'running') return null;
  const i = pickVariant(name);
  if (i === null) return null;
  const src = ctx.createBufferSource();
  src.buffer = buffers.get(name)![i]!;
  src.playbackRate.value = o.rate ?? 1;
  const g = ctx.createGain();
  g.gain.value = (SOUNDS[name] ?? 1) * (levels[name]?.[i] ?? 1) * (o.gain ?? 1);
  let node: AudioNode = src.connect(g);
  // Un poquito de paneo al azar ayuda a que nada suene idéntico dos veces.
  const pan = o.pan ?? (Math.random() * 0.3 - 0.15);
  const p = ctx.createStereoPanner(); p.pan.value = pan; node = node.connect(p);
  node.connect(master);
  src.start(ctx.currentTime + Math.max(0, (o.delay ?? 0) / 1000));
  return { src, gain: g };
}

const vary = (amt = 0.04) => 1 + (Math.random() * 2 - 1) * amt; // pequeñas variaciones para que no suene robótico

export const sfx = {
  click() { play('click', { rate: vary(0.06) }); },
  ink() { play('ink'); },
  flip() { play('flip', { rate: vary() }); },
  draw(level: 'claro' | 'penumbra' | 'oscuro') { play(`draw_${level}`, { rate: vary(0.02) }); },
  done(level: 'claro' | 'penumbra' | 'oscuro', _pts?: number) { play(`done_${level}`, { rate: vary(0.02) }); },
  reject() { play('reject'); },
  pase() { play('pase', { rate: vary() }); },
  luz() { play('luz'); },
  otra() { play('question'); },
  unlock() { play('unlock'); },
  magic() { play('magic', { rate: vary(0.03) }); },
  sneak() { play('sneak'); },
  whip() { play('whip', { rate: vary() }); },
  switchOff() { play('switch_off'); },
  coin(win: boolean) { play('coin_spin'); play(win ? 'coin_win' : 'coin_lose', { delay: 1550 }); },
  score(delta: number) { play(delta < 0 ? 'score_neg' : 'score', { rate: vary() }); },
  doorbell() { play('doorbell'); },
  stamp() { play('stamp', { rate: vary() }); },
  swish() { play('swish', { rate: vary() }); },
  /** Un "tic" por cada gajo que pasa bajo la gota, más el ruido de dados de fondo. */
  ruletaSpin(ticksAt: number[], startDelay: number) {
    play('ruleta_roll', { delay: startDelay, rate: 0.9 });
    ticksAt.forEach((ms, i) => play('tick', { delay: startDelay + ms, rate: 1 + (i % 3) * 0.04, gain: 0.7 + 0.3 * (i / ticksAt.length) }));
  },
  ruletaResult(delay = 0) { play('ruleta_result', { delay }); },
  win() { play('win'); },
  deseo() { play('deseo'); },
  startAmbience, stopAmbience,
};

/* ---------- Ambiente de la carta Oscura: latido que se acelera y un drone grave ---------- */
let oscuroOn = false;
let ambLevel: string | null = null;

/** Ambiente mientras hay una carta en juego. Oscura: latido intenso + drone. Penumbra: latido suave. */
function startAmbience(level: 'claro' | 'penumbra' | 'oscuro') {
  if (ambLevel === level) return;
  stopAmbience();
  ambLevel = level;
  if (level === 'oscuro') startOscuro();
  if (level === 'penumbra') startSoft();
}
function stopAmbience() {
  ambLevel = null;
  stopOscuro();
  softOn = false; clearTimeout(softTimer);
}
let softOn = false;
let softTimer: number | undefined;
function startSoft() {
  softOn = true;
  const t0 = Date.now();
  const beat = () => {
    if (!softOn) return;
    const tension = Math.min(1, (Date.now() - t0) / 30000);
    play('heartbeat', { rate: 1.05 + 0.05 * tension, gain: 0.38 + 0.2 * tension });
    softTimer = window.setTimeout(beat, 1550 - 350 * tension + Math.random() * 100);
  };
  softTimer = window.setTimeout(beat, 900);
}
let beatTimer: number | undefined;
let droneTimer: number | undefined;
let drones: { src: AudioBufferSourceNode; gain: GainNode }[] = [];

function startOscuro() {
  if (oscuroOn) return;
  oscuroOn = true;
  const t0 = Date.now();
  const beat = () => {
    if (!oscuroOn) return;
    const tension = Math.min(1, (Date.now() - t0) / 25000); // en 25 s llega al ritmo más rápido
    play('heartbeat', { rate: 0.96 + 0.08 * tension + Math.random() * 0.03, gain: 0.75 + 0.35 * tension });
    beatTimer = window.setTimeout(beat, 1150 - 420 * tension + Math.random() * 80);
  };
  beatTimer = window.setTimeout(beat, 1400); // arranca después del "DUN DUN DUUUN"
  const drone = () => {
    if (!oscuroOn || !ctx) return;
    const d = play('drone', { gain: 0.9 });
    if (d) {
      drones.push(d);
      const dur = (d.src.buffer?.duration ?? 8) - 2.2;
      droneTimer = window.setTimeout(drone, Math.max(2000, dur * 1000));
      d.src.onended = () => { drones = drones.filter((x) => x !== d); };
    }
  };
  droneTimer = window.setTimeout(drone, 600);
}

function stopOscuro() {
  if (!oscuroOn) return;
  oscuroOn = false;
  clearTimeout(beatTimer); clearTimeout(droneTimer);
  if (ctx) for (const d of drones) {
    d.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
    try { d.src.stop(ctx.currentTime + 1.5); } catch { /* ya terminó */ }
  }
  drones = [];
}
