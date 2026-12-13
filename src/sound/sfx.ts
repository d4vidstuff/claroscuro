/**
 * Sonidos de Claroscuro, sintetizados en vivo con Web Audio (no hay archivos de audio).
 * Todo pasa por un master con compresor y una reverb generada, para que suene "de sala".
 */

type Wave = OscillatorType;
let ctx: AudioContext | null = null;
let master: GainNode;
let verbIn: GainNode;
let muted = localStorage.getItem('cs-muted') === '1';
const listeners = new Set<() => void>();

function ac(): AudioContext {
  if (ctx) return ctx;
  ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 12; comp.knee.value = 6; comp.attack.value = 0.002; comp.release.value = 0.25;
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.7;
  master.connect(comp).connect(ctx.destination);
  // Reverb: respuesta al impulso hecha con ruido que decae.
  const conv = ctx.createConvolver();
  const len = Math.floor(ctx.sampleRate * 2.6);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  conv.buffer = buf;
  verbIn = ctx.createGain();
  const wet = ctx.createGain(); wet.gain.value = 0.5;
  verbIn.connect(conv).connect(wet).connect(master);
  return ctx;
}

/** Los navegadores solo dejan sonar después de un toque del usuario. */
export function unlockAudio() {
  const c = ac();
  if (c.state === 'suspended') c.resume();
}

export const isMuted = () => muted;
export function setMuted(v: boolean) {
  muted = v;
  localStorage.setItem('cs-muted', v ? '1' : '0');
  if (ctx) master.gain.setTargetAtTime(v ? 0 : 0.7, ctx.currentTime, 0.05);
  listeners.forEach((f) => f());
}
export function onMuteChange(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }

const ok = () => !muted && ctx && ctx.state === 'running';
const now = () => ac().currentTime;
const noteHz = (n: number) => 440 * Math.pow(2, (n - 69) / 12); // número MIDI → Hz

interface ToneOpt {
  type?: Wave; gain?: number; attack?: number; release?: number; glide?: number; detune?: number;
  lp?: number; lpTo?: number; q?: number; verb?: number; tremolo?: number; pan?: number;
}

function out(verb = 0.2, pan = 0): AudioNode {
  const c = ac();
  const g = c.createGain();
  g.connect(master);
  if (verb > 0) { const s = c.createGain(); s.gain.value = verb; g.connect(s).connect(verbIn); }
  if (pan) { const p = c.createStereoPanner(); p.pan.value = pan; p.connect(g); return p; }
  return g;
}

function tone(freq: number, t: number, dur: number, o: ToneOpt = {}) {
  const c = ac();
  const osc = c.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (o.glide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.glide), t + dur);
  if (o.detune) osc.detune.value = o.detune;
  const env = c.createGain();
  const peak = o.gain ?? 0.3;
  const a = o.attack ?? 0.005, r = o.release ?? 0.12;
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(peak, t + a);
  env.gain.setValueAtTime(peak, t + Math.max(a, dur - r));
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node: AudioNode = osc;
  if (o.lp) {
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t); f.Q.value = o.q ?? 0.7;
    if (o.lpTo) f.frequency.exponentialRampToValueAtTime(o.lpTo, t + dur);
    node.connect(f); node = f;
  }
  if (o.tremolo) {
    const lfo = c.createOscillator(); lfo.frequency.value = o.tremolo;
    const depth = c.createGain(); depth.gain.value = peak * 0.6;
    lfo.connect(depth).connect(env.gain); lfo.start(t); lfo.stop(t + dur + 0.05);
  }
  node.connect(env).connect(out(o.verb ?? 0.2, o.pan ?? 0));
  osc.start(t); osc.stop(t + dur + 0.05);
}

interface NoiseOpt { gain?: number; type?: BiquadFilterType; f?: number; fTo?: number; q?: number; attack?: number; verb?: number; pan?: number }
let noiseBuf: AudioBuffer | null = null;
function noise(t: number, dur: number, o: NoiseOpt = {}) {
  const c = ac();
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = c.createBiquadFilter(); f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.f ?? 1000, t);
  if (o.fTo) f.frequency.exponentialRampToValueAtTime(o.fTo, t + dur);
  const env = c.createGain();
  const peak = o.gain ?? 0.3, a = o.attack ?? 0.005;
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(peak, t + a);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(env).connect(out(o.verb ?? 0.15, o.pan ?? 0));
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
}

/** Golpe de timbal: seno que cae de tono + un poco de ruido. */
function timpani(t: number, freq = 70, gain = 0.7, dur = 1.2) {
  tone(freq * 1.6, t, dur, { glide: freq, gain, attack: 0.002, release: dur * 0.8, verb: 0.35 });
  tone(freq * 2.7, t, 0.3, { glide: freq * 2, gain: gain * 0.25, verb: 0.3 });
  noise(t, 0.12, { type: 'lowpass', f: 600, gain: gain * 0.4 });
}

/** Acorde de "metales": sierras desafinadas con filtro que se abre. */
function brass(notes: number[], t: number, dur: number, gain = 0.12, verb = 0.35) {
  for (const n of notes) for (const det of [-9, 0, 8]) {
    tone(noteHz(n), t, dur, { type: 'sawtooth', detune: det, gain, attack: 0.03, release: dur * 0.5, lp: 500, lpTo: 2400, q: 1.5, verb });
  }
}

/** Órgano tenebroso: varias armónicas. */
function organ(notes: number[], t: number, dur: number, gain = 0.06) {
  for (const n of notes) for (const [mult, g] of [[1, 1], [2, 0.6], [3, 0.35], [0.5, 0.7]] as const) {
    tone(noteHz(n) * mult, t, dur, { type: 'sine', gain: gain * g, attack: 0.15, release: dur * 0.6, verb: 0.6, tremolo: 5.5 });
  }
}

function cymbalSwell(t: number, dur: number, gain = 0.18) {
  noise(t, dur, { type: 'highpass', f: 6000, gain, attack: dur * 0.9, verb: 0.5 });
}

function thunder(t: number, gain = 0.6) {
  noise(t, 2.4, { type: 'lowpass', f: 900, fTo: 60, gain, attack: 0.02, verb: 0.6 });
  noise(t + 0.08, 0.5, { type: 'lowpass', f: 2500, fTo: 200, gain: gain * 0.6, verb: 0.4 });
  tone(45, t, 2.2, { glide: 28, gain: gain * 0.8, release: 1.6, verb: 0.4 });
}

/**
 * Risa malvada: una voz de sierra pasada por dos formantes de la vocal "a" y cortada en sílabas "ja".
 * `deep` la hace más grave y lenta.
 */
function evilLaugh(t: number, deep = 1, gain = 0.5) {
  const c = ac();
  const syll = [0.42, 0.17, 0.17, 0.17, 0.2, 0.42];
  const base = 150 / deep;
  let tt = t;
  syll.forEach((d, i) => {
    const osc = c.createOscillator(); osc.type = 'sawtooth';
    const f0 = i === 0 ? base * 0.9 : base * (1.35 - i * 0.06);
    osc.frequency.setValueAtTime(f0 * (i === 0 ? 0.8 : 1.08), tt);
    osc.frequency.exponentialRampToValueAtTime(f0 * (i === syll.length - 1 ? 0.62 : 0.92), tt + d);
    const vib = c.createOscillator(); vib.frequency.value = 6; const vg = c.createGain(); vg.gain.value = f0 * 0.03;
    vib.connect(vg).connect(osc.frequency);
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, tt);
    env.gain.exponentialRampToValueAtTime(gain, tt + (i === 0 ? 0.08 : 0.025));
    env.gain.exponentialRampToValueAtTime(0.0001, tt + d * 0.95);
    const dest = out(0.55);
    for (const [ff, q, g] of [[750, 8, 1], [1150, 9, 0.7], [2600, 10, 0.25]] as const) {
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff / Math.sqrt(deep); bp.Q.value = q;
      const fg = c.createGain(); fg.gain.value = g * 2.2;
      osc.connect(bp).connect(fg).connect(env);
    }
    // "j" aspirada al inicio de cada sílaba
    noise(tt, 0.05, { type: 'bandpass', f: 1800, q: 2, gain: gain * 0.25 });
    env.connect(dest);
    osc.start(tt); osc.stop(tt + d); vib.start(tt); vib.stop(tt + d);
    tt += d + (i === 0 ? 0.06 : 0.03);
  });
}

/* =================== SONIDOS DEL JUEGO =================== */

export const sfx = {
  click() {
    if (!ok()) return; const t = now();
    tone(820, t, 0.06, { type: 'triangle', glide: 520, gain: 0.3, verb: 0.05 });
    noise(t, 0.03, { type: 'highpass', f: 3000, gain: 0.05 });
  },

  /** Telón de tinta: un "fwoosh" que sube y baja. */
  ink() {
    if (!ok()) return; const t = now();
    noise(t, 0.55, { type: 'bandpass', f: 250, fTo: 1800, q: 0.8, gain: 0.22, attack: 0.25, verb: 0.3 });
    noise(t + 0.45, 0.5, { type: 'bandpass', f: 1600, fTo: 200, q: 0.8, gain: 0.16, attack: 0.05, verb: 0.3 });
    tone(110, t + 0.4, 0.4, { glide: 55, gain: 0.25 });
  },

  flip() {
    if (!ok()) return; const t = now();
    noise(t, 0.09, { type: 'highpass', f: 2500, gain: 0.25 });
    noise(t + 0.07, 0.06, { type: 'bandpass', f: 1200, gain: 0.15 });
  },

  /** Sacar una carta: cuanto más oscuro el nivel, más dramático. */
  draw(level: 'claro' | 'penumbra' | 'oscuro') {
    if (!ok()) return; const t = now();
    if (level === 'claro') {
      // Arpa suave hacia arriba
      [72, 76, 79, 84].forEach((n, i) => tone(noteHz(n), t + i * 0.07, 0.9, { type: 'triangle', gain: 0.14, release: 0.7, verb: 0.5 }));
      return;
    }
    if (level === 'penumbra') {
      // Trémolo de cuerdas en re menor + dos golpes de timbal: suspenso
      for (const n of [50, 53, 57]) tone(noteHz(n), t, 1.6, { type: 'sawtooth', gain: 0.05, attack: 0.1, release: 0.6, lp: 900, tremolo: 13, verb: 0.5 });
      timpani(t + 0.05, 73, 0.55, 0.8);
      timpani(t + 0.42, 73, 0.7, 1.2);
      tone(noteHz(74), t + 0.42, 1.1, { type: 'triangle', gain: 0.1, release: 0.8, verb: 0.6 });
      return;
    }
    // Oscuro: ¡DUN DUN DUUUN! con platillo que crece y retumbe grave
    cymbalSwell(t, 0.5, 0.14);
    brass([50, 38], t + 0.45, 0.32, 0.1); timpani(t + 0.45, 73, 0.75, 0.5);
    brass([53, 41], t + 0.85, 0.32, 0.1); timpani(t + 0.85, 82, 0.75, 0.5);
    brass([49, 37, 56], t + 1.25, 1.9, 0.11); timpani(t + 1.25, 62, 0.95, 2);
    tone(36, t + 1.25, 2.2, { glide: 30, gain: 0.5, release: 1.6, verb: 0.4 });
  },

  /** Cumplir una carta. Las altas suenan malvadas. */
  done(level: 'claro' | 'penumbra' | 'oscuro', pts: number) {
    if (!ok()) return; const t = now();
    if (level === 'claro') {
      [76, 79, 84, 88].forEach((n, i) => tone(noteHz(n), t + i * 0.06, 0.5, { type: 'sine', gain: 0.16, release: 0.4, verb: 0.4 }));
      tone(noteHz(96), t + 0.25, 0.8, { gain: 0.06, release: 0.7, verb: 0.6 });
      return;
    }
    if (level === 'penumbra') {
      // Escalita pícara y malévola en menor + pizzicatos que bajan + risita corta
      [62, 65, 68, 71].forEach((n, i) => tone(noteHz(n), t + i * 0.09, 0.22, { type: 'triangle', gain: 0.18, release: 0.15, verb: 0.3 }));
      [74, 70, 67, 62].forEach((n, i) => tone(noteHz(n), t + 0.45 + i * 0.12, 0.18, { type: 'triangle', gain: 0.16, verb: 0.3 }));
      organ([50, 56], t + 0.4, 1.2, 0.05);
      evilLaugh(t + 0.55, 0.9, 0.28);
      return;
    }
    // Oscuro: trueno, órgano con tritono y la gran risa malvada
    thunder(t, 0.45);
    organ([38, 44, 50, 53], t + 0.1, 2.8, 0.06);
    evilLaugh(t + 0.35, 1.35, 0.5);
    timpani(t + 2.3, 55, 0.6, 1.5);
    void pts;
  },

  reject() {
    if (!ok()) return; const t = now();
    // Trombón triste: wah wah wah waaah
    [[58, 0.32], [57, 0.32], [56, 0.32], [55, 1.0]].forEach(([n, d], i) => {
      tone(noteHz(n), t + i * 0.36, d, { type: 'sawtooth', gain: 0.12, attack: 0.04, lp: 500, lpTo: 1400, q: 4, glide: i === 3 ? noteHz(53) : undefined, tremolo: i === 3 ? 6 : 0, verb: 0.2 });
    });
  },

  pase() {
    if (!ok()) return; const t = now();
    noise(t, 0.35, { type: 'bandpass', f: 600, fTo: 3500, q: 1, gain: 0.5, attack: 0.04 });
    tone(500, t, 0.25, { glide: 1400, type: 'triangle', gain: 0.1 });
  },

  luz() {
    if (!ok()) return; const t = now();
    // Campanas brillantes que suben
    [84, 88, 91, 96, 100].forEach((n, i) => {
      tone(noteHz(n), t + i * 0.05, 1.6, { gain: 0.09, release: 1.4, verb: 0.7 });
      tone(noteHz(n) * 2.76, t + i * 0.05, 0.6, { gain: 0.03, release: 0.5, verb: 0.7 });
    });
    noise(t, 0.6, { type: 'highpass', f: 7000, gain: 0.06, attack: 0.2, verb: 0.6 });
  },

  otra() {
    if (!ok()) return; const t = now();
    tone(noteHz(67), t, 0.16, { type: 'triangle', gain: 0.18 });
    tone(noteHz(72), t + 0.16, 0.3, { type: 'triangle', gain: 0.18, glide: noteHz(75) });
  },

  unlock() {
    if (!ok()) return; const t = now();
    thunder(t, 0.7);
    organ([26, 33, 38, 39], t + 0.3, 3.2, 0.08);
    tone(noteHz(62), t + 0.9, 2.5, { type: 'sine', gain: 0.12, release: 2, verb: 0.9, tremolo: 4 });
    // gong
    for (const m of [1, 2.4, 3.9, 5.4]) tone(82 * m, t + 0.9, 3, { gain: 0.08 / m, release: 2.8, verb: 0.7 });
  },

  /** Comodín jugado: brillitos mágicos. */
  magic() {
    if (!ok()) return; const t = now();
    for (let i = 0; i < 10; i++) {
      const n = 84 + [0, 4, 7, 11, 12, 16, 19, 23][Math.floor(Math.random() * 8)];
      tone(noteHz(n), t + i * 0.045, 0.4, { gain: 0.07, release: 0.35, verb: 0.6, pan: Math.random() * 1.6 - 0.8 });
    }
    noise(t, 0.5, { type: 'highpass', f: 6000, fTo: 9000, gain: 0.05, verb: 0.5 });
  },

  /** Robo: pizzicato sigiloso. */
  sneak() {
    if (!ok()) return; const t = now();
    [55, 58, 55, 58, 61, 60, 59, 58].forEach((n, i) => tone(noteHz(n), t + i * 0.11, 0.1, { type: 'triangle', gain: 0.2, lp: 1800, verb: 0.2 }));
    tone(noteHz(43), t + 0.9, 0.3, { type: 'triangle', gain: 0.3 });
  },

  /** Látigo para "A tus órdenes". */
  whip() {
    if (!ok()) return; const t = now();
    noise(t, 0.12, { type: 'bandpass', f: 500, fTo: 5000, q: 1, gain: 0.25, attack: 0.08 });
    noise(t + 0.13, 0.08, { type: 'highpass', f: 2500, gain: 0.6 });
  },

  /** Apagón: interruptor y zumbido que se apaga. */
  switchOff() {
    if (!ok()) return; const t = now();
    noise(t, 0.03, { type: 'highpass', f: 2000, gain: 0.5 });
    tone(120, t + 0.02, 0.6, { type: 'sawtooth', glide: 40, gain: 0.08, lp: 600 });
  },

  coin(win: boolean) {
    if (!ok()) return; const t = now();
    for (let i = 0; i < 12; i++) {
      const tt = t + i * 0.12 * (1 - i * 0.03);
      tone(2600 + (i % 2) * 400, tt, 0.08, { gain: 0.05, verb: 0.2 });
    }
    tone(win ? noteHz(88) : noteHz(64), t + 1.6, 0.9, { gain: 0.15, release: 0.8, verb: 0.5 });
    tone(win ? noteHz(95) : noteHz(61), t + 1.6, 0.9, { gain: 0.08, release: 0.8, verb: 0.5 });
  },

  score(delta: number) {
    if (!ok()) return; const t = now();
    if (delta < 0) { tone(noteHz(60), t, 0.3, { type: 'square', glide: noteHz(48), gain: 0.06, lp: 1200 }); return; }
    const n = Math.min(delta, 6);
    for (let i = 0; i < n; i++) tone(noteHz(79 + i * 2), t + i * 0.06, 0.18, { type: 'square', gain: 0.08, lp: 3000 });
  },

  /** Timbre cuando la pareja entra a la sala. */
  doorbell() {
    if (!ok()) return; const t = now();
    tone(noteHz(76), t, 0.9, { gain: 0.2, release: 0.8, verb: 0.5 });
    tone(noteHz(72), t + 0.45, 1.2, { gain: 0.2, release: 1, verb: 0.5 });
  },

  /** Sello del pacto. */
  stamp() {
    if (!ok()) return; const t = now();
    tone(140, t, 0.25, { glide: 60, gain: 0.5 });
    noise(t, 0.08, { type: 'lowpass', f: 1200, gain: 0.4 });
  },

  swish() {
    if (!ok()) return; const t = now();
    noise(t, 0.45, { type: 'bandpass', f: 400, fTo: 2400, q: 1.2, gain: 0.45, attack: 0.15, pan: -0.4 });
  },

  /** Ruleta: redoble + "tic" en cada gajo, sincronizado con el giro. */
  ruletaSpin(ticksAt: number[], startDelay: number) {
    if (!ok()) return; const t = now() + startDelay / 1000;
    for (const ms of ticksAt) {
      const tt = t + ms / 1000;
      tone(1900, tt, 0.035, { type: 'square', gain: 0.05, lp: 4000 });
      noise(tt, 0.02, { type: 'highpass', f: 4000, gain: 0.08 });
    }
    // redoble de tambor
    const last = ticksAt[ticksAt.length - 1] ?? 3000;
    for (let ms = 0; ms < last; ms += 55) noise(t + ms / 1000, 0.05, { type: 'bandpass', f: 1800, q: 0.7, gain: 0.04 + 0.05 * (ms / last) });
  },

  ruletaResult(delay = 0) {
    if (!ok()) return; const t = now() + delay / 1000;
    timpani(t, 98, 0.5, 0.6);
    [79, 83, 86, 91].forEach((n, i) => tone(noteHz(n), t + i * 0.05, 0.7, { type: 'triangle', gain: 0.12, release: 0.6, verb: 0.5 }));
  },

  /** Fanfarria de victoria. */
  win() {
    if (!ok()) return; const t = now();
    for (let i = 0; i < 14; i++) timpani(t + i * 0.05, 70, 0.12 + i * 0.02, 0.2);
    cymbalSwell(t, 0.75, 0.2);
    brass([60, 64, 67], t + 0.8, 0.22, 0.09);
    brass([60, 64, 67], t + 1.05, 0.22, 0.09);
    brass([65, 69, 72], t + 1.3, 0.3, 0.09);
    brass([67, 71, 74, 79], t + 1.65, 1.8, 0.1);
    timpani(t + 1.65, 65, 0.9, 1.5);
    noise(t + 1.65, 1.8, { type: 'highpass', f: 5000, gain: 0.15, verb: 0.6 });
  },

  deseo() {
    if (!ok()) return; const t = now();
    this.magic();
    for (const n of [65, 69, 72, 77]) tone(noteHz(n), t + 0.3, 2, { type: 'triangle', gain: 0.07, attack: 0.2, release: 1.4, verb: 0.7 });
  },
};
