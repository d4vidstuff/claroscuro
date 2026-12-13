import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef } from 'react';

/* ---------- Formas de tinta generadas ---------- */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Mancha cerrada y orgánica con contorno suave (Catmull-Rom → Bézier). */
export function blobPath(seed: number, cx = 50, cy = 50, r = 40, jitter = 0.18, pts = 14): string {
  const rand = rng(seed);
  const p: [number, number][] = [];
  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const rr = r * (1 - jitter + rand() * jitter * 2);
    p.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return smooth(p);
}

function smooth(p: [number, number][]): string {
  const n = p.length;
  let d = `M${p[0][0].toFixed(2)},${p[0][1].toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return d + 'Z';
}

/** Salpicadura: puntas alternadas largas y cortas. */
export function splatPath(seed: number, r = 34): string {
  const rand = rng(seed);
  const pts: [number, number][] = [];
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.12;
    const spike = i % 2 === 0 && rand() > 0.35;
    const rr = spike ? r * (1.18 + rand() * 0.38) : r * (0.82 + rand() * 0.16);
    pts.push([50 + Math.cos(a) * rr, 50 + Math.sin(a) * rr]);
  }
  return smooth(pts);
}

export function droplets(seed: number, count = 7, minR = 44, maxR = 58) {
  const rand = rng(seed * 7 + 3);
  return Array.from({ length: count }, () => {
    const a = rand() * Math.PI * 2;
    const d = minR + rand() * (maxR - minR);
    return { x: 50 + Math.cos(a) * d, y: 50 + Math.sin(a) * d, r: 1.5 + rand() * 3.5 };
  });
}

/* ---------- Filtro "line boil" para el logo ---------- */
export function InkDefs() {
  const turb = useRef<SVGFETurbulenceElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let seed = 1;
    const id = setInterval(() => { seed = (seed % 5) + 1; turb.current?.setAttribute('seed', String(seed)); }, 140);
    return () => clearInterval(id);
  }, []);
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <filter id="boil" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence ref={turb} type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={1} result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale={2.6} xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}

/* ---------- Telón de tinta entre pantallas ---------- */
const COVER_PATH = blobPath(11, 50, 50, 44, 0.07, 40);
const COVER_DROPS = droplets(4, 10, 46, 50);

export function InkCurtain({ state }: { state: 'idle' | 'cover' | 'reveal' }) {
  return (
    <AnimatePresence>
      {state === 'cover' && (
        <motion.div key="cover" className="curtain" style={curtainBox('18%', '82%')}
          initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} exit={{ opacity: 1 }}
          transition={{ duration: 0.48, ease: [0.7, 0, 0.3, 1] }}>
          <InkSvg />
        </motion.div>
      )}
      {state === 'reveal' && (
        <motion.div key="reveal" className="curtain" style={curtainBox('82%', '18%')}
          initial={{ scale: 1, rotate: 0 }} animate={{ scale: 0, rotate: 25 }}
          transition={{ duration: 0.55, ease: [0.7, 0, 0.3, 1] }}>
          <InkSvg />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function curtainBox(x: string, y: string): React.CSSProperties {
  return {
    position: 'fixed', zIndex: 100, pointerEvents: 'none', width: '400vmax', height: '400vmax',
    left: `calc(${x} - 200vmax)`, top: `calc(${y} - 200vmax)`,
  };
}

function InkSvg() {
  return (
    <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
      <path d={COVER_PATH} fill="var(--ink)" />
      {COVER_DROPS.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.r * 0.5} fill="var(--ink)" />)}
    </svg>
  );
}

/* ---------- Mancha de puntos ---------- */
export function Splat({ seed, label, neg, x, y }: { seed: number; label: string; neg?: boolean; x: string; y: string }) {
  const path = useMemo(() => splatPath(seed), [seed]);
  const drops = useMemo(() => droplets(seed, 8, 52, 70), [seed]);
  return (
    <motion.div className={`splat ${neg ? 'neg' : ''}`} style={{ left: x, top: y, translate: '-50% -50%' }}
      initial={{ scale: 0, rotate: -40 }} animate={{ scale: [0, 1.25, 1], rotate: [-40, 8, 0] }}
      exit={{ scale: 0.6, opacity: 0, y: -30 }} transition={{ duration: 0.45 }}>
      <svg viewBox="0 0 100 100">
        <path d={path} fill="var(--ink)" />
        {drops.map((d, i) => (
          <motion.circle key={i} r={d.r} fill="var(--ink)" initial={{ cx: 50, cy: 50 }} animate={{ cx: d.x, cy: d.y }}
            transition={{ duration: 0.35, ease: 'easeOut' }} />
        ))}
      </svg>
      <b>{label}</b>
    </motion.div>
  );
}

/* ---------- Avatar de tinta ---------- */
export function Avatar({ name, seed, light }: { name: string; seed: number; light?: boolean }) {
  const d = useMemo(() => blobPath(seed, 50, 50, 42, 0.12, 10), [seed]);
  return (
    <div className="avatar">
      <svg viewBox="0 0 100 100" style={{ overflow: 'visible' }}>
        <path d={d} fill={light ? 'var(--paper)' : 'var(--ink)'} stroke="var(--ink)" strokeWidth={4} />
      </svg>
      <b style={light ? { color: 'var(--ink)' } : undefined}>{(name || '?').trim().charAt(0).toUpperCase()}</b>
    </div>
  );
}

/* ---------- Luna (logo) ---------- */
export function Moon({ size = 92 }: { size?: number }) {
  const outer = useMemo(() => blobPath(3, 50, 50, 44, 0.035, 18), []);
  return (
    <motion.svg viewBox="0 0 100 100" width={size} height={size} className="moon boil" style={{ overflow: 'visible' }}
      animate={{ rotate: [0, -8, 6, 0] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}>
      <defs><clipPath id="moon-c"><path d={outer} /></clipPath></defs>
      <path d={outer} fill="var(--paper)" />
      <motion.path clipPath="url(#moon-c)" fill="var(--ink)"
        animate={{ d: ['M50,0 C20,20 20,80 50,100 L0,100 L0,0Z', 'M58,0 C30,25 30,75 58,100 L0,100 L0,0Z', 'M50,0 C20,20 20,80 50,100 L0,100 L0,0Z'] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }} />
      <path d={outer} fill="none" stroke="var(--ink)" strokeWidth={6} />
    </motion.svg>
  );
}

/* ---------- Manchas decorativas de fondo ---------- */
/** Gotas que salen de una mancha en una dirección, cada vez más chicas, como un salpicón de verdad. */
function trail(seed: number, angleDeg: number, count: number, from: number, to: number, r0: number, r1: number) {
  const rand = rng(seed);
  const a = (angleDeg * Math.PI) / 180;
  return Array.from({ length: count }, (_, i) => {
    const k = count === 1 ? 0 : i / (count - 1);
    const d = from + (to - from) * k + (rand() - 0.5) * 6;
    const side = (rand() - 0.5) * (6 + 14 * k); // se abren a medida que se alejan
    return {
      x: 50 + Math.cos(a) * d - Math.sin(a) * side,
      y: 50 + Math.sin(a) * d + Math.cos(a) * side,
      r: Math.max(0.7, r0 + (r1 - r0) * k + (rand() - 0.5) * 1.2),
    };
  });
}

export function Deco() {
  const a = useMemo(() => splatPath(21, 30), []);
  const b = useMemo(() => blobPath(8, 50, 50, 30, 0.2, 9), []);
  // Arriba a la izquierda: salpicón que entra en diagonal hacia el centro de la pantalla
  const ta = useMemo(() => [...trail(5, 14, 6, 42, 80, 4, 1.1), ...trail(9, 64, 3, 42, 58, 2.6, 1)], []);
  // Abajo a la derecha: gotas que suben hacia la izquierda
  const tb = useMemo(() => [...trail(12, 192, 5, 38, 72, 3.4, 1), ...trail(17, 238, 2, 38, 50, 2, 1.1)], []);
  return (
    <>
      <svg className="deco" viewBox="0 0 100 100" style={{ width: 'clamp(160px, 42vw, 230px)', left: 'calc(clamp(160px, 42vw, 230px) * -0.4)', top: 'calc(clamp(160px, 42vw, 230px) * -0.38)' }}>
        <path d={a} fill="var(--ink)" />
        {ta.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.r} fill="var(--ink)" />)}
      </svg>
      <svg className="deco" viewBox="0 0 100 100" style={{ width: 'clamp(130px, 34vw, 180px)', right: 'calc(clamp(130px, 34vw, 180px) * -0.36)', bottom: 'calc(clamp(130px, 34vw, 180px) * -0.36)' }}>
        <path d={b} fill="var(--ink)" />
        {tb.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.r} fill="var(--ink)" />)}
      </svg>
    </>
  );
}

/** Tres puntos de tinta que rebotan. */
export function Dots() {
  return (
    <span className="dots">
      {[0, 1, 2].map((i) => (
        <motion.i key={i} animate={{ y: [0, -8, 0], scale: [1, 1.2, 1] }} transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }} />
      ))}
    </span>
  );
}
