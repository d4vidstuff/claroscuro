import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SOS } from '../game/cards';
import { CurrentCard, DECK_TEXT, LEVELS, Level, Options, SHOT_MS, SHOT_SEGMENTS, SOS_BASE, State, cardAt } from '../game/engine';
import { sfx } from '../sound/sfx';
import { fmtTime } from './cards';
import { iconFor } from './cardIcons';
import { CardIcon } from './icons';
import { Btn } from './common';
import { blobPath } from './ink';

/* =================== OPCIONES DE LA SALA =================== */
export function OptionsPanel({ opts, set }: { opts: Options; set: (o: Options) => void }) {
  return (
    <div className="opts">
      <div className="opt-card">
        <div className="eyebrow">Para tomar</div>
        <ShotGlass size={34} fill={opts.alcohol ? 0.75 : 0} />
        <div className="seg" role="radiogroup" aria-label="Alcohol">
          <button role="radio" aria-checked={!opts.alcohol} className={!opts.alcohol ? 'on' : ''} onClick={() => set({ ...opts, alcohol: false })}
            data-tip="Se juega sin alcohol.">Sin alcohol</button>
          <button role="radio" aria-checked={opts.alcohol} className={opts.alcohol ? 'on' : ''} onClick={() => set({ ...opts, alcohol: true })}
            data-tip="Cada 2 rondas gira la ruleta del shot y elige quién toma.">Con alcohol</button>
        </div>
        <p className="opt-desc">{opts.alcohol ? 'Cada 2 rondas, la ruleta del shot elige quién toma. Con moderación y agua cerca.' : 'Sin ruleta del shot.'}</p>
      </div>

      <div className={`opt-card sos-opt ${opts.sos ? 'on' : ''}`}>
        <span className="novedad">Novedad</span>
        <div className="eyebrow">Expansión</div>
        <div className="sos-name">Sos mía/o…</div>
        <p className="opt-desc">{SOS.length} cartas rosas de pose con tiempo («2 minutos en cuatro»). Salen solo en el mazo Oscuro y valen 3 puntos.</p>
        <p className="opt-warn">Recomendada solo para parejas. Nada de amigos.</p>
        <button className={`switch ${opts.sos ? 'on' : ''}`} role="switch" aria-checked={opts.sos} onClick={() => set({ ...opts, sos: !opts.sos })}
          data-tip={opts.sos ? 'Expansión activada.' : 'Activá la expansión para esta partida.'}>
          <i /> <span>{opts.sos ? 'Activada' : 'Activar'}</span>
        </button>
      </div>
    </div>
  );
}

export function OptionChips({ opts }: { opts?: Options }) {
  if (!opts) return null;
  return (
    <div className="chips">
      <span className="chip" data-tip={opts.alcohol ? 'Cada 2 rondas gira la ruleta del shot.' : 'Partida sin alcohol.'}>{opts.alcohol ? 'Con alcohol' : 'Sin alcohol'}</span>
      {opts.sos && <span className="chip pink" data-tip="Expansión activada: cartas de pose en el mazo Oscuro.">♥ Sos mía/o…</span>}
    </div>
  );
}

/** Vasito de shot dibujado en tinta; `fill` de 0 a 1. */
export function ShotGlass({ size = 40, fill = 0.7, animate }: { size?: number; fill?: number; animate?: boolean }) {
  const h = 34 * fill;
  return (
    <svg viewBox="0 0 40 48" width={size} height={size * 1.2} className="shot-glass" aria-hidden>
      <defs><clipPath id="sg"><path d="M7 8 L33 8 L29 44 L11 44 Z" /></clipPath></defs>
      <g clipPath="url(#sg)">
        <motion.rect x={0} width={40} fill="var(--ink)" initial={animate ? { y: 44, height: 0 } : false}
          animate={{ y: 44 - h, height: h }} transition={{ duration: 0.9, delay: animate ? 0.3 : 0 }} />
      </g>
      <path d="M7 8 L33 8 L29 44 L11 44 Z" fill="none" stroke="var(--ink)" strokeWidth={3} strokeLinejoin="round" />
      <path d="M5 8 L35 8" stroke="var(--ink)" strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}

/* =================== RULETA DEL SHOT =================== */
export const SHOT_INTRO = 600;
export const SHOT_SPIN = 3600;
export const SHOT_SEG = 360 / SHOT_SEGMENTS.length;
export const shotTarget = (res: number) => 360 * 7 - (res * SHOT_SEG + SHOT_SEG / 2);

function arc(i: number, n: number, r = 48) {
  const a0 = ((i * 360 / n - 90) * Math.PI) / 180, a1 = (((i + 1) * 360 / n - 90) * Math.PI) / 180;
  return `M50,50 L${50 + r * Math.cos(a0)},${50 + r * Math.sin(a0)} A${r},${r} 0 0 1 ${50 + r * Math.cos(a1)},${50 + r * Math.sin(a1)} Z`;
}

export function ShotWheel({ state }: { state: State }) {
  const sh = state.shot;
  const [now, setNow] = useState(Date.now());
  const [mountAt] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(id); }, []);
  const splash = useMemo(() => blobPath(sh ? sh.n : 4, 50, 50, 47, 0.16, 12), [sh?.n]);
  if (!sh) return null;
  const elapsed = now - sh.at;
  const late = mountAt - sh.at > SHOT_INTRO + 400;
  const done = elapsed >= SHOT_INTRO + SHOT_SPIN;
  const seg = SHOT_SEGMENTS[sh.result];
  const name = (p: 0 | 1) => state.players[p]!.name;
  const label = (x: typeof seg) => (x === 'both' ? 'Los dos' : x === 'none' ? 'Salvados' : name(x));
  const result = seg === 'both' ? '¡Shot para los dos!' : seg === 'none' ? '¡Se salvaron!' : `¡Shot para ${name(seg)}!`;
  return (
    <motion.div className="overlay shot-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="center" initial={{ y: -40, rotate: -6, scale: 0.6 }} animate={{ y: 0, rotate: -2, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}>
        <div className="eyebrow">Ruleta del shot</div>
        <h2 className="display" style={{ fontSize: 32, marginTop: 4 }}>¿Quién toma?</h2>
      </motion.div>
      <div className="wheel-wrap" data-tip="Cada 2 rondas gira sola. Con moderación.">
        <motion.svg viewBox="0 0 100 100" className="wheel-splash" initial={{ scale: 0, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} transition={{ duration: 0.5 }}>
          <path d={splash} fill="var(--ink)" />
        </motion.svg>
        <motion.svg viewBox="0 0 100 100" className="wheel" initial={{ rotate: 0 }}
          animate={{ rotate: elapsed >= SHOT_INTRO ? shotTarget(sh.result) : 0 }}
          transition={{ duration: late ? 0 : SHOT_SPIN / 1000, ease: [0.15, 0.6, 0.1, 1] }}>
          {SHOT_SEGMENTS.map((x, i) => {
            const dark = i % 2 === 0;
            const special = x === 'both' || x === 'none';
            const mid = i * SHOT_SEG + SHOT_SEG / 2;
            return (
              <g key={i}>
                <path d={arc(i, SHOT_SEGMENTS.length)} fill={special ? '#fff' : dark ? 'var(--ink)' : 'var(--paper)'} stroke="var(--ink)" strokeWidth={1.2} />
                <g transform={`rotate(${mid} 50 50)`}>
                  <text x={50} y={17} textAnchor="middle" dominantBaseline="middle" fontSize={label(x).length > 7 ? 4.2 : 5}
                    fontWeight={900} fill={dark && !special ? 'var(--paper)' : 'var(--ink)'} transform="rotate(90 50 17)" style={{ fontFamily: 'var(--body)' }}>
                    {label(x).slice(0, 10)}
                  </text>
                </g>
              </g>
            );
          })}
          <circle cx={50} cy={50} r={48} fill="none" stroke="var(--ink)" strokeWidth={2.4} />
          <circle cx={50} cy={50} r={11} fill="var(--paper)" stroke="var(--ink)" strokeWidth={2.4} />
        </motion.svg>
        <div className="wheel-hub"><ShotGlass size={20} fill={0.6} /></div>
        <svg viewBox="0 0 40 50" className="wheel-pointer">
          <path d="M20 48 C 10 30, 4 24, 4 15 A16 16 0 0 1 36 15 C 36 24, 30 30, 20 48Z" fill="var(--ink)" stroke="var(--paper)" strokeWidth={2.5} />
          <circle cx={20} cy={15} r={5} fill="var(--paper)" />
        </svg>
      </div>
      <div className="shot-result">
        <AnimatePresence>
          {done && (
            <motion.div className="shot-stamp" initial={{ scale: 3, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: -3, opacity: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 15 }}>
              {seg !== 'none' && <ShotGlass size={30} fill={0.85} animate />}
              <span>{result}</span>
            </motion.div>
          )}
        </AnimatePresence>
        {done && <p className="muted center" style={{ fontSize: 12, marginTop: 8 }}>Tomen con moderación · el juego sigue solo</p>}
      </div>
    </motion.div>
  );
}
export const SHOT_TOTAL = SHOT_MS;

/* =================== TEMPORIZADOR DE CARTAS DE POSE =================== */
export function PoseTimer({ card, offset, onStart }: { card: CurrentCard; offset: number; onStart: () => void }) {
  const secs = cardAt(card.level, card.idx).secs ?? 0;
  const [now, setNow] = useState(Date.now());
  const startedHere = useRef(false);
  const lastTick = useRef(-1);
  const rang = useRef(false);
  useEffect(() => {
    if (!card.timerAt) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [card.timerAt]);
  const hostNow = now - offset;
  const left = card.timerAt ? Math.max(0, secs * 1000 - (hostNow - card.timerAt)) : secs * 1000;
  const sLeft = Math.ceil(left / 1000);
  useEffect(() => {
    if (!card.timerAt) return;
    if (left > 0) startedHere.current = true;
    if (left > 0 && sLeft <= 5 && sLeft !== lastTick.current) { lastTick.current = sLeft; sfx.click(); }
    if (left === 0 && startedHere.current && !rang.current) { rang.current = true; sfx.luz(); }
  }, [sLeft, left, card.timerAt]);
  if (!card.timerAt) {
    return <Btn small className="full timer-btn" onClick={onStart} data-tip="Arranca la cuenta regresiva en los dos dispositivos.">▶ Empezar · {fmtTime(secs)}</Btn>;
  }
  const pct = 1 - left / (secs * 1000);
  return (
    <div className={`pose-timer full ${left === 0 ? 'end' : ''}`}>
      <span className="pt-time">{left === 0 ? '¡Tiempo!' : fmtTime(sLeft)}</span>
      <span className="pt-bar"><i style={{ width: `${pct * 100}%` }} /></span>
    </div>
  );
}

/* =================== VER EL MAZO =================== */
type CardStatus = 'available' | 'used' | 'current' | 'locked';

export function DeckViewer({ open, onClose, state }: { open: boolean; onClose: () => void; state: State | null }) {
  const sosOn = !!state?.opts?.sos;
  const cols: { level: Level; items: { idx: number; status: CardStatus }[] }[] = (['claro', 'penumbra', 'oscuro'] as Level[]).map((level) => {
    const base = DECK_TEXT[level].map((_, i) => i);
    const all = level === 'oscuro' ? base.concat(SOS.map((_, i) => SOS_BASE + i)) : base;
    const remaining = state ? new Set(state.decks[level]) : null;
    return {
      level,
      items: all.map((idx) => {
        let status: CardStatus = 'available';
        if (idx >= SOS_BASE && !sosOn) status = 'locked';
        else if (state?.card && state.card.level === level && state.card.idx === idx) status = 'current';
        else if (remaining && !remaining.has(idx)) status = 'used';
        return { idx, status };
      }),
    };
  });
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="deck-viewer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="dv-in" initial={{ y: 60, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 60, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 26 }}>
            <div className="dv-top">
              <h2 className="display">El mazo</h2>
              <button className="icon-btn" aria-label="Cerrar" onClick={onClose}>✕</button>
            </div>
            <div className="dv-legend">
              <span><i className="lg-av" /> Disponible</span><span><i className="lg-used" /> Ya salió</span><span><i className="lg-lock" /> Expansión bloqueada</span>
            </div>
            <div className="dv-cols">
              {cols.map(({ level, items }) => {
                const usable = items.filter((x) => x.status !== 'locked');
                const left = usable.filter((x) => x.status === 'available').length;
                return (
                  <div key={level} className={`dv-col ${level}`}>
                    <div className="dv-head">
                      <span className="dv-sym">{LEVELS[level].sym}</span>
                      <b>{LEVELS[level].name}</b>
                      <small>{state ? `Quedan ${left}/${usable.length}` : `${usable.length} cartas`}</small>
                    </div>
                    {items.map(({ idx, status }) => {
                      const c = cardAt(level, idx);
                      return (
                        <div key={idx} className={`dv-card ${status} ${c.sos ? 'sos' : ''}`}
                          data-tip={status === 'locked' ? 'Expansión «Sos mía/o…»: se activa al crear la sala.' : status === 'used' ? 'Ya salió en esta partida.' : status === 'current' ? 'Es la carta que está en juego.' : undefined}>
                          <span className="dv-k"><CardIcon name={iconFor(level, idx)} className="dv-ico" />{c.sos ? `♥ ${c.pose} · ${fmtTime(c.secs!)}` : c.k === 'V' ? 'Verdad' : 'Reto'}{status === 'locked' ? ' 🔒' : ''}</span>
                          <span className="dv-t">{c.t}</span>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
