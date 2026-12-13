import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { GameEvent, P, State } from '../game/engine';
import { Splat, blobPath, droplets } from './ink';

type FxBody =
  | { kind: 'splat'; p: P; delta: number; side: 'l' | 'r'; seed: number }
  | { kind: 'toast'; text: string }
  | { kind: 'unlock' }
  | { kind: 'luz' }
  | { kind: 'coin'; coin: 'cara' | 'ceca'; text: string };
type Fx = FxBody & { id: number };

let fxId = 0;

/** Reacciona a state.event y dibuja manchas, avisos y animaciones de pantalla completa. */
export function Effects({ state, me }: { state: State | null; me: P | null }) {
  const [fx, setFx] = useState<Fx[]>([]);
  const seen = useRef<number | null>(state?.event?.id ?? null);

  const add = (f: FxBody, ms: number, delay = 0) => {
    const id = ++fxId;
    setTimeout(() => {
      setFx((l) => [...l, { ...f, id } as Fx]);
      setTimeout(() => setFx((l) => l.filter((x) => x.id !== id)), ms);
    }, delay);
  };

  useEffect(() => {
    const e: GameEvent | null | undefined = state?.event;
    if (!e || e.id === seen.current || me === null) return;
    seen.current = e.id;
    const name = (p: P) => state!.players[p]?.name ?? '';
    let delay = 0;

    if (e.kind === 'coin') {
      const winner = e.scores![0].p;
      add({ kind: 'coin', coin: e.coin!, text: e.coin === 'cara' ? `¡Cara! +3 para ${name(winner)}` : `¡Ceca! +3 para ${name(winner)}` }, 2600);
      delay = 1900;
    }
    if (e.kind === 'luz') add({ kind: 'luz' }, 1100);
    if (e.text && e.kind !== 'coin') add({ kind: 'toast', text: e.text }, 2400, e.kind === 'luz' ? 700 : 0);
    if (e.kind === 'start') add({ kind: 'toast', text: `Empieza ${name(e.by!)}` }, 2200, 500);
    e.scores?.forEach((s, i) => {
      if (!s.delta) return;
      add({ kind: 'splat', p: s.p, delta: s.delta, side: s.p === me ? 'l' : 'r', seed: e.id % 97 + i * 7 }, 1500, delay + i * 160 + (e.kind === 'score' ? 250 : 0));
    });
    if (e.kind === 'unlock') add({ kind: 'unlock' }, 2600, delay + 900);
  }, [state?.event?.id]);

  return (
    <div className="fx">
      <AnimatePresence>
        {fx.map((f) => {
          if (f.kind === 'splat') {
            const neg = f.delta < 0;
            const r = document.querySelector(`[data-player="${f.p}"]`)?.getBoundingClientRect();
            const x = r ? `${r.left + r.width * 0.62}px` : f.side === 'l' ? '27%' : '73%';
            const y = r ? `${r.top + r.height * 0.5}px` : '150px';
            return <Splat key={f.id} seed={f.seed} neg={neg} label={(neg ? '' : '+') + f.delta} x={x} y={y} />;
          }
          if (f.kind === 'toast') return (
            <motion.div key={f.id} className="toast" initial={{ y: -30, scale: 0.6, rotate: -6, opacity: 0 }} animate={{ y: 0, scale: 1, rotate: -1.5, opacity: 1 }}
              exit={{ y: -20, opacity: 0, scale: 0.8 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}>{f.text}</motion.div>
          );
          if (f.kind === 'unlock') return <Unlock key={f.id} />;
          if (f.kind === 'luz') return (
            <motion.div key={f.id} className="luz-flash" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: 1.1, times: [0, 0.15, 0.6, 1] }}>
              <motion.span initial={{ scale: 0.4, rotate: -10 }} animate={{ scale: 1, rotate: 0 }}>☼ Luz</motion.span>
            </motion.div>
          );
          if (f.kind === 'coin') return <Coin key={f.id} coin={f.coin} text={f.text} />;
          return null;
        })}
      </AnimatePresence>
    </div>
  );
}

function Unlock() {
  const path = useMemo(() => blobPath(99, 50, 50, 44, 0.08, 36), []);
  const drops = useMemo(() => droplets(99, 14, 40, 62), []);
  return (
    <motion.div className="flood" exit={{ opacity: 0, transition: { duration: 0.5 } }}>
      <motion.svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', width: '100%', height: '100%', overflow: 'visible' }}>
        <motion.g initial={{ scale: 0 }} animate={{ scale: 3.2 }} transition={{ duration: 0.9, ease: [0.6, 0, 0.3, 1] }} style={{ transformOrigin: '50px 50px' }}>
          <path d={path} fill="var(--ink)" />
          {drops.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.r} fill="var(--ink)" />)}
        </motion.g>
      </motion.svg>
      <motion.div className="flood-text" initial={{ scale: 0.3, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: -3 }} transition={{ delay: 0.6, type: 'spring', stiffness: 260, damping: 14 }}>
        <div style={{ fontFamily: 'DejaVu Sans, system-ui', fontSize: 64 }}>●</div>
        <div className="display">Se abrió<br />la oscuridad</div>
        <div className="eyebrow" style={{ marginTop: 14 }}>El mazo Oscuro ya está disponible</div>
      </motion.div>
    </motion.div>
  );
}

function Coin({ coin, text }: { coin: 'cara' | 'ceca'; text: string }) {
  const turns = coin === 'cara' ? 1800 : 1980;
  return (
    <motion.div className="modal-bg" style={{ background: 'rgba(246,242,234,.9)', flexDirection: 'column', display: 'flex', gap: 24, alignItems: 'center', justifyContent: 'center' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div style={{ perspective: 800 }}>
        <motion.div className="coin" initial={{ rotateY: 0, y: 0 }} animate={{ rotateY: turns, y: [0, -160, 0] }} transition={{ duration: 1.6, ease: [0.2, 0.6, 0.3, 1] }}>
          <div className="f">Cara</div>
          <div className="b">Ceca</div>
        </motion.div>
      </div>
      <motion.div className="display" style={{ fontSize: 30 }} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.6 }}>{text}</motion.div>
    </motion.div>
  );
}
