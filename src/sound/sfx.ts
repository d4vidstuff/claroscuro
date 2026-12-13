/**
 * Sonidos de Claroscuro: muestras CC0 (Kenney y OpenGameArt) procesadas para el juego
 * (ver public/sfx/CREDITOS.md). Se cargan una vez y se reproducen con Web Audio.
 */

let ctx: AudioContext | null = null;
let master: GainNode;
let muted = localStorage.getItem('cs-muted') === '1';
const listeners = new Set<() => void>();
const buffers = new Map<string, AudioBuffer>();
let loading: Promise<void> | null = null;

/** Volumen relativo de cada sonido, para que ninguno tape a los demás. */
const SOUNDS: Record<string, number> = {
  click: 0.5, tick: 0.45, question: 0.6, ink: 0.55, swish: 0.6, pase: 0.8, flip: 0.7,
  draw_claro: 0.85, draw_penumbra: 0.9, draw_oscuro: 1, done_claro: 0.8, done_penumbra: 0.85, done_oscuro: 1,
  reject: 0.75, luz: 0.9, magic: 0.85, sneak: 0.7, whip: 0.85, switch_off: 0.8, coin_spin: 0.9, coin_win: 0.8,
  coin_lose: 0.8, score: 0.8, score_neg: 0.7, doorbell: 0.75, stamp: 0.8, ruleta_result: 0.8, ruleta_roll: 0.35,
  unlock: 1, win: 0.95, deseo: 0.85,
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

/** Descarga y decodifica todos los sonidos (una sola vez). */
export function preloadSounds(): Promise<void> {
  if (loading) return loading;
  const c = ac();
  const base = import.meta.env.BASE_URL || '/';
  loading = Promise.all(Object.keys(SOUNDS).map(async (name) => {
    try {
      const res = await fetch(`${base}sfx/${name}.mp3`);
      const data = await res.arrayBuffer();
      buffers.set(name, await c.decodeAudioData(data));
    } catch { /* si un sonido no carga, el juego sigue en silencio para ese efecto */ }
  })).then(() => undefined);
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
function play(name: string, o: { delay?: number; gain?: number; rate?: number; pan?: number } = {}) {
  if (muted || !ctx || ctx.state !== 'running') return;
  const buf = buffers.get(name);
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = o.rate ?? 1;
  const g = ctx.createGain();
  g.gain.value = (SOUNDS[name] ?? 1) * (o.gain ?? 1);
  let node: AudioNode = src.connect(g);
  if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; node = node.connect(p); }
  node.connect(master);
  src.start(ctx.currentTime + Math.max(0, (o.delay ?? 0) / 1000));
}

const vary = (amt = 0.04) => 1 + (Math.random() * 2 - 1) * amt; // pequeñas variaciones para que no suene robótico

export const sfx = {
  click() { play('click', { rate: vary(0.06) }); },
  ink() { play('ink'); },
  flip() { play('flip', { rate: vary() }); },
  draw(level: 'claro' | 'penumbra' | 'oscuro') { play(`draw_${level}`); },
  done(level: 'claro' | 'penumbra' | 'oscuro', _pts?: number) { play(`done_${level}`); },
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
};
