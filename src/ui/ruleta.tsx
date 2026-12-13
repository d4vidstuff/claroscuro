import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { COMODIN } from '../game/cards';
import { State } from '../game/engine';
import { NamedCardView } from './cards';
import { blobPath } from './ink';

const SHORT = ['Robo', 'Escudo', 'Delegar', 'Doble', 'Espejo', 'Prenda', 'Órdenes', 'Apagón', 'Moneda'];
const N = COMODIN.length;
const SEG = 360 / N;

// Línea de tiempo (ms desde que empezó la ronda). La comparten los dos dispositivos.
export const INTRO = 700;
export const SPIN = 3300;
const SHOW = 1500;
export const startOf = (k: number) => INTRO + k * (SPIN + SHOW);
export const SEG_DEG = SEG;
export const SPIN_EASE = [0.15, 0.6, 0.1, 1] as const;

function arc(i: number, r = 48) {
  const a0 = ((i * SEG - 90) * Math.PI) / 180;
  const a1 = (((i + 1) * SEG - 90) * Math.PI) / 180;
  return `M50,50 L${50 + r * Math.cos(a0)},${50 + r * Math.sin(a0)} A${r},${r} 0 0 1 ${50 + r * Math.cos(a1)},${50 + r * Math.sin(a1)} Z`;
}

/** Ángulo final de la ruleta para que el resultado quede bajo la gota de tinta. */
export const target = (k: number, res: number) => 360 * 6 * (k + 1) - (res * SEG + SEG / 2);

export function Ruleta({ state }: { state: State }) {
  const r = state.ruleta;
  const [now, setNow] = useState(Date.now());
  const [mountAt] = useState(Date.now());
  useEffect(() => {
    if (!r) return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [r?.n]);
  const splash = useMemo(() => blobPath(r ? r.n : 3, 50, 50, 47, 0.16, 12), [r?.n]);
  if (!r) return null;

  const elapsed = now - r.at;
  // k = jugador que está girando (0 o 1); revealed = cuántos resultados ya se ven.
  const k = elapsed < startOf(1) ? 0 : 1;
  const spinning = elapsed >= startOf(k) && elapsed < startOf(k) + SPIN;
  const revealed = [elapsed >= startOf(0) + SPIN, elapsed >= startOf(1) + SPIN];
  const spinner = state.players[r.order[k]]!;
  const done = revealed[1];
  // Si alguien entra tarde, la ruleta salta a su posición sin volver a girar.
  const late = mountAt - r.at > startOf(k) + 400;

  return (
    <motion.div className="overlay ruleta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { delay: 0.2 } }}>
      <motion.div className="center" initial={{ y: -40, rotate: -6, scale: 0.6 }} animate={{ y: 0, rotate: -2, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}>
        <div className="eyebrow">✦ Ronda comodín ✦</div>
        <AnimatePresence mode="wait">
          <motion.h2 key={done ? 'done' : k} className="display" style={{ fontSize: 34, marginTop: 4, lineHeight: 1.05 }}
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
            {done ? '¡A jugar!' : `Gira ${spinner.name}`}
          </motion.h2>
        </AnimatePresence>
      </motion.div>

      <div className="wheel-wrap" data-tip="La ruleta gira sola para cada uno. Lo que sale va directo a la mano.">
        <motion.svg viewBox="0 0 100 100" className="wheel-splash" initial={{ scale: 0, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} transition={{ duration: 0.5 }}>
          <path d={splash} fill="var(--ink)" />
        </motion.svg>
        <motion.svg viewBox="0 0 100 100" className="wheel"
          initial={{ rotate: k === 1 ? target(0, r.results[0]) : 0 }}
          animate={{ rotate: elapsed >= startOf(k) ? target(k, r.results[k]) : k === 1 ? target(0, r.results[0]) : 0 }}
          transition={{ duration: late ? 0 : SPIN / 1000, ease: [...SPIN_EASE] }}>
          {SHORT.map((name, i) => {
            const dark = i % 2 === 0;
            const mid = i * SEG + SEG / 2;
            return (
              <g key={i}>
                <path d={arc(i)} fill={dark ? 'var(--ink)' : 'var(--paper)'} stroke="var(--ink)" strokeWidth={1.2} />
                <g transform={`rotate(${mid} 50 50)`}>
                  <text x={50} y={14} textAnchor="middle" fontSize={4.6} fontWeight={800} fill={dark ? 'var(--paper)' : 'var(--ink)'}
                    style={{ fontFamily: 'var(--body)', letterSpacing: '.04em' }} transform="rotate(90 50 14)" dominantBaseline="middle">
                    {name}
                  </text>
                </g>
              </g>
            );
          })}
          <circle cx={50} cy={50} r={48} fill="none" stroke="var(--ink)" strokeWidth={2.4} />
          <circle cx={50} cy={50} r={10} fill="var(--paper)" stroke="var(--ink)" strokeWidth={2.4} />
          <text x={50} y={51} textAnchor="middle" dominantBaseline="middle" fontSize={9} style={{ fontFamily: 'DejaVu Sans, system-ui' }}>✦</text>
        </motion.svg>
        <motion.svg viewBox="0 0 40 50" className="wheel-pointer" animate={spinning ? { rotate: [0, -14, 0, -10, 0] } : { rotate: 0 }}
          transition={spinning ? { duration: 0.25, repeat: Infinity } : undefined}>
          <path d="M20 48 C 10 30, 4 24, 4 15 A16 16 0 0 1 36 15 C 36 24, 30 30, 20 48Z" fill="var(--ink)" stroke="var(--paper)" strokeWidth={2.5} />
          <circle cx={20} cy={15} r={5} fill="var(--paper)" />
        </motion.svg>
      </div>

      <div className="ruleta-results">
        {[0, 1].map((i) => {
          const p = state.players[r.order[i]]!;
          return (
            <div key={i} className="rr">
              <div className="rr-name">{p.name}</div>
              <AnimatePresence mode="wait">
                {revealed[i] ? (
                  <motion.div key="card" style={{ width: 120, fontSize: 9 }} initial={{ scale: 0, rotate: -25, y: -60 }} animate={{ scale: 1, rotate: i ? 3 : -3, y: 0 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 15 }} data-tip={COMODIN[r.results[i]].t}>
                    <NamedCardView kind="comodin" idx={r.results[i]} />
                  </motion.div>
                ) : (
                  <motion.div key="slot" className="rr-slot" exit={{ scale: 0.5, opacity: 0 }}>?</motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
