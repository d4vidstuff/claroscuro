import { COMODIN, DESEO } from '../game/cards';
import { DECK_TEXT, LEVELS, Level } from '../game/engine';

export function LevelCardView({ level, idx, className = '', extra }: { level: Level; idx: number; className?: string; extra?: number }) {
  const L = LEVELS[level];
  const c = DECK_TEXT[level][idx];
  const pts = L.pts + (extra ?? 0);
  return (
    <div className={`card ${level} ${className}`}>
      <div className="hd"><span className="sym">{L.sym}</span><span className="lv">{L.name}</span><span className="pt">{pts}</span></div>
      <div className="kd">— {c.k === 'V' ? 'Verdad' : 'Reto'} —</div>
      <div className="tx"><span>{c.t}</span></div>
      <div className="ft"><span>Claroscuro</span><span>{L.tag} · {pts} {pts === 1 ? 'punto' : 'puntos'}</span></div>
    </div>
  );
}

export function NamedCardView({ kind, idx, className = '' }: { kind: 'comodin' | 'deseo'; idx: number; className?: string }) {
  const c = (kind === 'comodin' ? COMODIN : DESEO)[idx];
  const label = kind === 'comodin' ? 'Comodín' : 'Deseo';
  const sym = kind === 'comodin' ? '✦' : '♥';
  return (
    <div className={`card ${kind} ${className}`}>
      <div className="hd"><span className="sym">{sym}</span><span className="lv">{label}</span></div>
      <div className="ti">{c.n}</div>
      <div className="rl" />
      <div className="tx"><span>{c.t}</span></div>
      <div className="ft"><span>Claroscuro</span><span>{label}</span></div>
    </div>
  );
}

const BACKS = {
  claro: { s: '○', l: 'Claro' },
  penumbra: { s: '◐', l: 'Penumbra' },
  oscuro: { s: '●', l: 'Oscuro' },
  comodin: { s: '✦', l: 'Comodín' },
  deseo: { s: '♥', l: 'Deseo' },
};

export function CardBack({ kind, style, sub }: { kind: keyof typeof BACKS; style?: React.CSSProperties; sub?: string }) {
  const b = BACKS[kind];
  return (
    <div className={`back ${kind}`} style={style}>
      <div className="lbl">
        <span className="bs">{b.s}</span>
        <span className="bn">Claroscuro</span>
        <span className="bl">{b.l}</span>
        {sub && <span className="bsub">{sub}</span>}
      </div>
    </div>
  );
}
