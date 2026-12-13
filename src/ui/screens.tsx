import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { COMODIN, DESEO } from '../game/cards';
import { C, DEFAULT_OPTS, LEVELS, Level, Options, P, RULETA_EVERY, SHOT_EVERY, State, UNLOCK, WIN, cardAt, turnsToRuleta, turnsToShot } from '../game/engine';
import { COMODIN_ICONS } from './cardIcons';
import { CardIcon } from './icons';
import { DeckViewer, OptionChips, OptionsPanel, PoseTimer, ShotGlass, ShotWheel } from './extras';
import { Room, RoomSnapshot, normalizeCode } from '../net/room';
import type { GameRoom } from '../net/local';
import { CardBack, LevelCardView, NamedCardView } from './cards';
import { Btn, Modal, RulesModal, stagger } from './common';
import { Avatar, Dots, Moon, blobPath } from './ink';
import { Ruleta } from './ruleta';
import { SoundToggle } from './sound-toggle';
import { sfx } from '../sound/sfx';

const other = (p: P): P => (p === 0 ? 1 : 0);

/* =================== INICIO =================== */
export function Home({ onCreate, onJoin, onLocal, onResumeLocal }: { onCreate: (name: string) => void; onJoin: () => void; onLocal: () => void; onResumeLocal?: () => void }) {
  const [name, setName] = useState(localStorage.getItem('cs-name') || '');
  const [adult, setAdult] = useState(localStorage.getItem('cs-18') === '1');
  const [rules, setRules] = useState(false);
  const [deck, setDeck] = useState(false);
  const ok = name.trim().length > 0 && adult;
  const save = () => { if (name.trim()) localStorage.setItem('cs-name', name.trim()); localStorage.setItem('cs-18', '1'); };
  return (
    <div className="col home">
      <motion.div className="hero" {...stagger(0)}>
        <HeroCards />
        <h1 className="display boil">Claroscuro</h1>
        <div className="tag">Un juego de luces y sombras para dos <span className="badge18 small" data-tip="Algunas cartas son explícitas. Es para jugar en pareja, entre adultos.">+18</span></div>
      </motion.div>

      <motion.div className="home-form" {...stagger(1)}>
        <input className="input" maxLength={16} value={name} placeholder="Tu nombre" aria-label="Tu nombre"
          data-tip="Así te va a ver tu pareja durante el juego." onChange={(e) => setName(e.target.value)} />
        <AdultCheck on={adult} set={setAdult} />
      </motion.div>

      <motion.div className="modes" {...stagger(2)}>
        <button className="mode dark" disabled={!ok} data-tip={ok ? 'Abrís una sala y le pasás el código a tu pareja.' : 'Escribí tu nombre y confirmá que sos mayor de edad.'}
          onClick={() => { save(); onCreate(name.trim()); }}>
          <span className="mi">◐</span><b>Crear sala</b><small>Cada uno en su celu</small>
        </button>
        <button className="mode" disabled={!adult} data-tip="Si tu pareja ya creó una sala, entrás con su código de 4 letras."
          onClick={() => { save(); onJoin(); }}>
          <span className="mi">#</span><b>Tengo código</b><small>Entrar a su sala</small>
        </button>
        <button className="mode wide" disabled={!adult} data-tip="Los dos en este celu o compu, pasándoselo en cada turno. Sin internet."
          onClick={() => { save(); onLocal(); }}>
          <span className="mi">⇄</span><b>Jugar en este dispositivo</b><small>Se pasan el celu en cada turno</small>
        </button>
      </motion.div>

      <motion.div className="home-links" {...stagger(3)}>
        {onResumeLocal && <button className="link-btn" data-tip="Retomás la partida que quedó a medias en este dispositivo." onClick={onResumeLocal}>Seguir partida guardada</button>}
        <button className="link-btn" data-tip="Las reglas completas en un minuto." onClick={() => setRules(true)}>¿Cómo se juega?</button>
        <button className="link-btn" data-tip="Todas las cartas del juego, por nivel." onClick={() => setDeck(true)}>Ver el mazo</button>
      </motion.div>
      <RulesModal open={rules} onClose={() => setRules(false)} />
      <DeckViewer open={deck} onClose={() => setDeck(false)} state={null} />
    </div>
  );
}

/** Los tres mazos en abanico sobre el título, meciéndose. */
function HeroCards() {
  const lv = ['claro', 'penumbra', 'oscuro'] as const;
  return (
    <div className="hero-cards" aria-hidden>
      {lv.map((k, i) => (
        <motion.div key={k} className="hero-card" style={{ zIndex: i === 1 ? 3 : 1 }}
          initial={{ y: 60, rotate: 0, opacity: 0 }}
          animate={{ y: [i === 1 ? -8 : 4, i === 1 ? -14 : 0, i === 1 ? -8 : 4], rotate: [(i - 1) * 14, (i - 1) * 16 + 1, (i - 1) * 14], opacity: 1, x: (i - 1) * 46 }}
          transition={{ y: { duration: 3.2 + i * 0.4, repeat: Infinity, ease: 'easeInOut' }, rotate: { duration: 3.6 + i * 0.3, repeat: Infinity, ease: 'easeInOut' }, opacity: { delay: 0.2 + i * 0.12 }, x: { type: 'spring', stiffness: 160, damping: 14, delay: 0.2 + i * 0.12 } }}>
          <CardBack kind={k} />
        </motion.div>
      ))}
    </div>
  );
}

function AdultCheck({ on, set }: { on: boolean; set: (v: boolean) => void }) {
  return (
    <div className={`check ${on ? 'on' : ''}`} role="checkbox" aria-checked={on} tabIndex={0} data-tip="Hay que confirmarlo para poder jugar." 
      onClick={() => set(!on)} onKeyDown={(e) => e.key === ' ' && set(!on)}>
      <motion.span className="box" animate={{ scale: on ? [1, 1.25, 1] : 1 }}>{on ? '✓' : ''}</motion.span>
      <span>Tengo 18 años o más y juego con mi pareja, de común acuerdo.</span>
    </div>
  );
}

/* =================== UNIRSE =================== */
export function Join({ initialCode, onJoin, onBack }: { initialCode: string; onJoin: (name: string, code: string) => void; onBack: () => void }) {
  const [name, setName] = useState(localStorage.getItem('cs-name') || '');
  const [code, setCode] = useState(initialCode);
  const [adult, setAdult] = useState(localStorage.getItem('cs-18') === '1');
  const ok = name.trim() && code.length === 4 && adult;
  return (
    <div className="col center-v">
      <motion.div className="center" {...stagger(0)}>
        <div className="eyebrow">Entrar a una sala</div>
        <h2 className="display boil" style={{ fontSize: 46, marginTop: 6 }}>Te esperan</h2>
      </motion.div>
      <motion.div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }} {...stagger(1)}>
        <label className="field">
          <span className="eyebrow">Código de sala</span>
          <input className="input code" data-tip="Las 4 letras que le aparecen a tu pareja en su pantalla." inputMode="text" autoCapitalize="characters" maxLength={4} value={code} placeholder="····"
            onChange={(e) => setCode(normalizeCode(e.target.value))} />
        </label>
        <label className="field">
          <span className="eyebrow">Tu nombre</span>
          <input className="input" maxLength={16} value={name} placeholder="¿Cómo te llamamos?" onChange={(e) => setName(e.target.value)} />
        </label>
        <AdultCheck on={adult} set={setAdult} />
        <Btn kind="primary" wide disabled={!ok} data-tip="Te conectamos directo con el celular o la compu de tu pareja." onClick={() => {
          localStorage.setItem('cs-name', name.trim()); localStorage.setItem('cs-18', '1'); onJoin(name.trim(), code);
        }}>Entrar</Btn>
      </motion.div>
      <motion.div className="center" {...stagger(2)}><button className="link-btn" onClick={onBack}>Volver</button></motion.div>
    </div>
  );
}

/* =================== PARTIDA LOCAL =================== */
export function LocalSetup({ onStart, onBack }: { onStart: (a: string, b: string, opts: Options) => void; onBack: () => void }) {
  const [a, setA] = useState(localStorage.getItem('cs-name') || '');
  const [b, setB] = useState(localStorage.getItem('cs-name-2') || '');
  const [opts, setOpts] = useState<Options>(loadOpts());
  const ok = a.trim() && b.trim();
  return (
    <div className="col center-v">
      <motion.div className="center" {...stagger(0)}>
        <div className="eyebrow">En este dispositivo</div>
        <h2 className="display boil" style={{ fontSize: 46, marginTop: 6 }}>Los dos acá</h2>
      </motion.div>
      <motion.div className="duo" {...stagger(1)}>
        <Avatar name={a || '?'} seed={5} />
        <span className="amp">&amp;</span>
        <Avatar name={b || '?'} seed={18} light />
      </motion.div>
      <motion.div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }} {...stagger(2)}>
        <label className="field">
          <span className="eyebrow">Jugador/a 1</span>
          <input className="input" maxLength={16} value={a} placeholder="Nombre" onChange={(e) => setA(e.target.value)} />
        </label>
        <label className="field">
          <span className="eyebrow">Jugador/a 2</span>
          <input className="input" maxLength={16} value={b} placeholder="Nombre" onChange={(e) => setB(e.target.value)} />
        </label>
        <p className="muted" style={{ fontSize: 13 }}>Se pasan el celu o la compu en cada turno. La pantalla siempre dice a quién le toca.</p>
      </motion.div>
      <motion.div {...stagger(3)}><OptionsPanel opts={opts} set={(o) => { setOpts(o); saveOpts(o); }} /></motion.div>
      <motion.div {...stagger(4)}>
        <Btn kind="primary" wide disabled={!ok} data-tip="Empieza la partida en este dispositivo." onClick={() => {
          localStorage.setItem('cs-name', a.trim()); localStorage.setItem('cs-name-2', b.trim()); onStart(a.trim(), b.trim(), opts);
        }}>A jugar</Btn>
      </motion.div>
      <motion.div className="center" {...stagger(5)}><button className="link-btn" onClick={onBack}>Volver</button></motion.div>
    </div>
  );
}

function loadOpts(): Options {
  try { return { ...DEFAULT_OPTS, ...JSON.parse(localStorage.getItem('cs-opts') || '{}') }; } catch { return { ...DEFAULT_OPTS }; }
}
function saveOpts(o: Options) { localStorage.setItem('cs-opts', JSON.stringify(o)); }

/* =================== CONFIGURAR SALA (EN LÍNEA) =================== */
export function CreateSetup({ name, onCreate, onBack }: { name: string; onCreate: (opts: Options) => void; onBack: () => void }) {
  const [opts, setOpts] = useState<Options>(loadOpts());
  return (
    <div className="col center-v">
      <motion.div className="center" {...stagger(0)}>
        <div className="eyebrow">Nueva sala de {name}</div>
        <h2 className="display boil" style={{ fontSize: 44, marginTop: 6 }}>¿Cómo juegan?</h2>
      </motion.div>
      <motion.div {...stagger(1)}><OptionsPanel opts={opts} set={(o) => { setOpts(o); saveOpts(o); }} /></motion.div>
      <motion.div {...stagger(2)}>
        <Btn kind="primary" wide data-tip="Abre la sala con estas opciones y te da el código." onClick={() => onCreate(opts)}>
          <span className="ico">◐</span> Crear sala
        </Btn>
      </motion.div>
      <motion.div className="center" {...stagger(3)}><button className="link-btn" onClick={onBack}>Volver</button></motion.div>
    </div>
  );
}

/* =================== SALA DE ESPERA =================== */
export function Lobby({ room, snap, onLeave }: { room: Room; snap: RoomSnapshot; onLeave: () => void }) {
  const [copied, setCopied] = useState(false);
  const isHost = room.role === 'host';
  const copy = async () => {
    try { await navigator.clipboard.writeText(room.link); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* sin permiso */ }
  };
  const share = () => navigator.share?.({ title: 'Claroscuro', text: `Vení a jugar Claroscuro conmigo. Código: ${room.code}`, url: room.link }).catch(() => {});
  return (
    <div className="col center-v">
      <motion.div className="center" {...stagger(0)}>
        <div className="eyebrow">{isHost ? 'Tu sala' : 'Entrando a la sala'}</div>
      </motion.div>
      <motion.div className="code-tiles" data-tip="Este es el código de la sala. Tu pareja lo escribe en «Tengo un código»." {...stagger(1)}>
        {room.code.split('').map((ch, i) => (
          <motion.span key={i} initial={{ y: -60, opacity: 0, rotate: -30 }} animate={{ y: 0, opacity: 1, rotate: i % 2 ? 2.5 : -3 }}
            transition={{ delay: 0.35 + i * 0.09, type: 'spring', stiffness: 400, damping: 14 }}>{ch}</motion.span>
        ))}
      </motion.div>

      {snap.status === 'error' ? (
        <motion.div className="col" style={{ gap: 12 }} {...stagger(2)}>
          <div className="err">{snap.error}</div>
          <Btn wide onClick={onLeave}>Volver al inicio</Btn>
        </motion.div>
      ) : isHost ? (
        <>
          <motion.div className="panel center" style={{ display: 'flex', flexDirection: 'column', gap: 12 }} {...stagger(2)}>
            <p>Pasale el código o el link a tu pareja. Cuando entre, empieza el juego.</p>
            <Btn kind="primary" wide data-tip="Copia un link que ya trae el código. Tu pareja solo tiene que abrirlo." onClick={copy}>{copied ? '¡Link copiado!' : 'Copiar link'}</Btn>
            {'share' in navigator && <Btn wide data-tip="Mandá el link por WhatsApp o la app que quieras." onClick={share}>Compartir</Btn>}
          </motion.div>
          <motion.div className="center" style={{ display: 'flex', gap: 12, justifyContent: 'center', alignItems: 'center', fontWeight: 700 }} {...stagger(3)}>
            {snap.status === 'waiting' ? <>Esperando a tu pareja <Dots /></> : <>Abriendo la sala <Dots /></>}
          </motion.div>
        </>
      ) : (
        <motion.div className="center" style={{ display: 'flex', gap: 12, justifyContent: 'center', alignItems: 'center', fontWeight: 700 }} {...stagger(2)}>
          {snap.status === 'reconnecting' ? 'Buscando la sala' : 'Conectando'} <Dots />
        </motion.div>
      )}
      <motion.div className="center" {...stagger(4)}><button className="link-btn" data-tip="Cierra la sala y volvés al inicio." onClick={onLeave}>Cancelar</button></motion.div>
    </div>
  );
}

/* =================== PACTO =================== */
export function Pacto({ state, me, room }: { state: State; me: P; room: GameRoom }) {
  const local = room.role === 'local';
  const [a, b] = state.players as [State['players'][0], NonNullable<State['players'][1]>];
  const mine = state.players[me]!;
  if (state.phase === 'quien') {
    return (
      <div className="col center-v">
        <motion.div className="center" {...stagger(0)}>
          <div className="eyebrow">Para empezar</div>
          <h2 className="display boil" style={{ fontSize: 44, marginTop: 6, lineHeight: 1 }}>¿Quién dio el último beso?</h2>
        </motion.div>
        <motion.div className="duo" {...stagger(1)}>
          {[a, b].map((pl, i) => (
            <motion.button key={i} className="p" style={{ background: 'none', border: 0, cursor: 'pointer' }} data-tip={`Empieza ${pl.name}.`}
              whileHover={{ scale: 1.08, rotate: i ? 4 : -4 }} whileTap={{ scale: 0.9 }}
              onClick={() => room.dispatch({ type: 'first', p: i as P })}>
              <Avatar name={pl.name} seed={i * 13 + 5} light={i === 1} />
              <span>{pl.name}</span>
            </motion.button>
          ))}
        </motion.div>
        <motion.p className="center muted" {...stagger(2)}>Esa persona empieza. Cualquiera de los dos puede tocar.</motion.p>
      </div>
    );
  }
  return (
    <div className="col center-v">
      <motion.div className="duo" {...stagger(0)}>
        <div className="p"><Avatar name={a.name} seed={5} /><span>{a.name}</span>{!local && <span className={`tick ${a.accepted ? 'ok' : ''}`}>{a.accepted ? 'Acepta' : '…'}</span>}</div>
        <span className="amp">&amp;</span>
        <div className="p"><Avatar name={b.name} seed={18} light /><span>{b.name}</span>{!local && <span className={`tick ${b.accepted ? 'ok' : ''}`}>{b.accepted ? 'Acepta' : '…'}</span>}</div>
      </motion.div>
      <motion.div className="panel" {...stagger(1)}>
        <h2 className="display" style={{ fontSize: 34, marginBottom: 12 }}>El pacto</h2>
        <div className="rules-list">
          <p><b>1. Hablen de los límites.</b> Lo que no entra en el juego, se dice ahora en voz alta.</p>
          <p><b>2. La palabra de seguridad es «Luz».</b> Hay un botón en cada carta: cualquiera lo toca y la carta se cancela, sin perder puntos.</p>
          <p><b>3. Nadie hace nada que no quiera.</b> El juego es para disfrutarlo juntos.</p>
        </div>
        <div style={{ marginTop: 12 }}><OptionChips opts={state.opts} /></div>
      </motion.div>
      <motion.div {...stagger(2)}>
        {local
          ? <Btn kind="primary" wide data-tip="Los dos aceptan juntos, desde este dispositivo." onClick={() => room.dispatch({ type: 'accept' })}>Aceptamos el pacto</Btn>
          : mine.accepted
          ? <div className="center" style={{ fontWeight: 700, display: 'flex', gap: 10, justifyContent: 'center' }}>Esperando a {state.players[other(me)]!.name} <Dots /></div>
          : <Btn kind="primary" wide data-tip="Cuando los dos acepten, empieza el juego." onClick={() => room.dispatch({ type: 'accept' })}>Acepto el pacto</Btn>}
      </motion.div>
    </div>
  );
}

/* =================== JUEGO =================== */
export function Game({ state, me, room, snap, onLeave }: { state: State; me: P; room: GameRoom; snap: RoomSnapshot; onLeave: () => void }) {
  const local = room.role === 'local';
  const [rules, setRules] = useState(false);
  const [leave, setLeave] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  const [deck, setDeck] = useState(false);
  const [order, setOrder] = useState<Level[]>(() => {
    try { const o = JSON.parse(localStorage.getItem('cs-deck-order') || 'null'); if (Array.isArray(o) && o.length === 3) return o; } catch { /* */ }
    return ['claro', 'penumbra', 'oscuro'];
  });
  const dragged = useRef(false);
  const fanRef = useRef<HTMLDivElement>(null);
  const moveDeck = (lv: Level, to: number) => {
    const n = order.filter((x) => x !== lv);
    n.splice(to, 0, lv);
    setOrder(n);
    localStorage.setItem('cs-deck-order', JSON.stringify(n));
  };
  const opp = other(me);
  const myTurn = state.turn === me && state.phase === 'turn';
  const pl = state.players[me]!;
  const turnName = state.players[state.turn]!.name;
  const mods = state.mods[state.turn];
  const modChips = ([
    mods.double && ['Doble ×2', 'La próxima carta cumplida vale el doble.'],
    mods.delegate && ['Delegar', 'La próxima carta la cumple la pareja y los puntos son para quien juega el turno.'],
    mods.mirror && ['Espejo', 'La próxima carta la cumplen los dos y los dos suman.'],
    mods.blackout && ['Apagón +1', 'La próxima carta se cumple a oscuras y vale 1 punto extra.'],
  ].filter(Boolean)) as [string, string][];

  return (
    <div className="col game-wrap" style={{ gap: 18 }}>
      <motion.div className="topbar full" {...stagger(0)}>
        <span className="display mini-logo">Claroscuro</span>
        <div style={{ display: 'flex', gap: 10 }}>
          <SoundToggle />
          <button className="icon-btn" aria-label="Ver el mazo" data-tip="Ver el mazo: qué cartas quedan y cuáles ya salieron." onClick={() => setDeck(true)}>
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round"><rect x="3" y="6" width="11" height="15" rx="2" /><path d="M8 3h11a2 2 0 0 1 2 2v13" /></svg>
          </button>
          <button className="icon-btn" aria-label="Reglas" data-tip="Ver las reglas." onClick={() => setRules(true)}>?</button>
          <button className="icon-btn" aria-label="Salir" data-tip="Salir de la partida." onClick={() => setLeave(true)}>✕</button>
        </div>
      </motion.div>

      <motion.div className="score-bar" {...stagger(1)}>
        {(local ? [0, 1] as P[] : [me, opp]).map((p) => <PlayerPanel key={p} state={state} p={p} me={me} local={local} online={p === me || snap.partnerOnline} />)}
      </motion.div>

      <motion.div className="status-block" {...stagger(2)}>
        <AnimatePresence mode="wait">
          <motion.div key={state.turn + '-' + state.phase} className="status"
            initial={{ opacity: 0, y: 14, rotate: -3 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: -14 }}>
            {state.phase === 'ruleta' ? 'Ronda comodín' : state.phase === 'shot' ? 'Ruleta del shot' : local ? (state.phase === 'card' ? `Carta para ${state.players[state.card!.doer]!.name}` : `Turno de ${turnName}`) : state.turn === me ? (state.phase === 'card' ? 'Tu carta' : 'Tu turno') : `Turno de ${turnName}`}
            {(local || state.turn === me) && state.phase === 'turn' && !state.orders && <span className="status-hint">elegí un mazo</span>}
          </motion.div>
        </AnimatePresence>
        <div className="chips">
        {state.phase !== 'ruleta' && (() => {
          const n = turnsToRuleta(state);
          return (
            <span className="chip" data-tip={`Cada ${RULETA_EVERY / 2} rondas los dos giran la ruleta y ganan un comodín.`}>
              ✦ Ruleta {n === 1 ? 'en el próximo turno' : `en ${n} turnos`}
            </span>
          );
        })()}
        {state.opts?.alcohol && state.phase !== 'shot' && (() => {
          const n = turnsToShot(state);
          return (
            <span className="chip shot-chip" data-tip={`Con alcohol: cada ${SHOT_EVERY / 2} rondas gira la ruleta del shot.`}>
              <ShotGlass size={11} fill={0.7} /> Shot {n === 1 ? 'en el próximo turno' : `en ${n} turnos`}
            </span>
          );
        })()}
        {modChips.map(([c, t]) => <span key={c} className="chip dark" data-tip={t}>{c}</span>)}
        {!local && !snap.partnerOnline && <span className="chip" data-tip="Cuando vuelva a abrir la página, la partida sigue donde quedó.">{state.players[opp]!.name} se desconectó. Esperando…</span>}
        {snap.status === 'reconnecting' && <span className="chip">Reconectando…</span>}
        </div>
      </motion.div>

      <motion.div className="fan-area" {...stagger(3)}>
        <div className="fan" ref={fanRef}>
          {(['claro', 'penumbra', 'oscuro'] as Level[]).map((lv) => {
            const i = order.indexOf(lv);
            const locked = lv === 'oscuro' && !state.unlocked;
            const can = myTurn && !locked && !state.orders;
            const L = LEVELS[lv];
            const desc = lv === 'claro' ? 'Cartas suaves para entrar en clima.' : lv === 'penumbra' ? 'Cartas picantes: besos, prendas y confesiones.' : 'Cartas +18, las que más puntos dan.';
            const why = locked ? ` Se abre cuando alguien llegue a ${UNLOCK} puntos.` : !myTurn ? ' Esperá tu turno para sacar.' : state.orders ? ' Primero terminen «A tus órdenes».' : ' Tocá o deslizá hacia arriba para sacar. Arrastrá de lado para barajar.';
            const sosHere = lv === 'oscuro' && state.opts?.sos;
            const rot = (i - 1) * 9;
            return (
              <motion.button key={lv} layout className={`deck fan-${i} ${can ? 'can' : ''} ${sosHere ? 'has-sos' : ''}`} aria-disabled={!can} aria-label={`Mazo ${L.name}`}
                data-tip={`${L.sym} ${L.name}: ${L.pts} ${L.pts === 1 ? 'punto' : 'puntos'}. ${desc}${sosHere ? ' Incluye las cartas rosas de «Sos mía/o…».' : ''}${why}`}
                style={{ zIndex: i === 1 ? 3 : i === 2 ? 2 : 1, touchAction: 'none' }}
                initial={{ rotate: rot, y: i === 1 ? -10 : 10, scale: i === 1 ? 1.06 : 0.97 }}
                animate={{ rotate: rot, y: i === 1 ? -10 : 10, scale: i === 1 ? 1.06 : 0.97 }}
                transition={{ layout: { type: 'spring', stiffness: 380, damping: 28 } }}
                drag dragSnapToOrigin dragElastic={0.55}
                whileDrag={{ scale: 1.12, rotate: 0, zIndex: 20, cursor: 'grabbing' }}
                onDragStart={() => { dragged.current = true; sfx.flip(); }}
                onDragEnd={(_, info) => {
                  setTimeout(() => { dragged.current = false; }, 50);
                  // Hacia arriba: saca la carta. De lado: cambia el mazo de lugar (barajar).
                  if (info.offset.y < -70 && Math.abs(info.offset.y) > Math.abs(info.offset.x) && can) { room.dispatch({ type: 'draw', level: lv }); return; }
                  const w = (fanRef.current?.clientWidth ?? 300) * 0.3;
                  const to = Math.max(0, Math.min(2, i + Math.round(info.offset.x / w)));
                  if (to !== i) { moveDeck(lv, to); sfx.swish(); }
                }}
                whileHover={can ? { y: (i === 1 ? -10 : 10) - 18, rotate: rot * 0.5, scale: 1.08, zIndex: 5 } : undefined}
                whileTap={can ? { scale: 0.94 } : undefined}
                onClick={() => { if (dragged.current) return; if (can) room.dispatch({ type: 'draw', level: lv }); }}>
                <span className="stack" /><span className="stack" />
                <CardBack kind={lv} sub={`${L.tag} · ${L.pts} ${L.pts === 1 ? 'punto' : 'puntos'}`}
                  style={{ opacity: locked ? 0.3 : 1, filter: locked ? 'blur(1.5px)' : undefined }} />
                {locked && <span className="lock"><div>🔒<br />Se abre<br />a los {UNLOCK}</div></span>}
                {sosHere && !locked && <span className="sos-tag">♥ Sos mía/o…</span>}
              </motion.button>
            );
          })}
        </div>
        {myTurn && <div className="fan-hint">Arrastrá los mazos para barajarlos · deslizá uno hacia arriba para sacar</div>}
      </motion.div>

      <motion.div className="hand-row" {...stagger(4)}>
        <div className="hand-label" data-tip="Cartas de poder. Se juegan en tu turno, antes de sacar carta.">
          <span className="s">✦</span>{local ? `Comodines de ${pl.name}` : 'Tus comodines'}
        </div>
        {pl.hand.length === 0 ? <p className="muted" style={{ fontSize: 13 }}>Ninguno todavía: salen en la Ronda comodín.</p> : (
          <div className="hand">
            {pl.hand.map((id, i) => (
              <motion.button key={id + '-' + i} className="mini" data-tip={COMODIN[id].t} onClick={() => setPick(id)}
                initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: i % 2 ? 2 : -2 }} whileTap={{ scale: 0.9 }}>
                <CardIcon name={COMODIN_ICONS[id]} className="mini-ico" />{COMODIN[id].n}
              </motion.button>
            ))}
          </div>
        )}
      </motion.div>

      <CardOverlay state={state} me={me} room={room} local={local} offset={snap.offset ?? 0} />
      <AnimatePresence>{state.phase === 'shot' && state.shot && <ShotWheel key={state.shot.n} state={state} />}</AnimatePresence>
      <DeckViewer open={deck} onClose={() => setDeck(false)} state={state} />
      {local && <Handoff state={state} />}
      <AnimatePresence>{state.phase === 'ruleta' && state.ruleta && <Ruleta key={state.ruleta.n} state={state} />}</AnimatePresence>
      <OrdersBar state={state} me={me} room={room} />

      <Modal open={pick !== null} onClose={() => setPick(null)}>
        {pick !== null && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center' }}>
            <div style={{ width: 220, fontSize: 15 }}><NamedCardView kind="comodin" idx={pick} /></div>
            {pick === C.ESCUDO
              ? <p className="center muted">El Escudo se usa cuando ya tenés una carta delante.</p>
              : !myTurn ? <p className="center muted">Los comodines se juegan en tu turno, antes de sacar carta.</p> : null}
            <div className="actions">
              <Btn data-tip="Te lo quedás para más adelante." onClick={() => setPick(null)}>Guardar</Btn>
              <Btn kind="primary" disabled={!myTurn || pick === C.ESCUDO || !!state.orders}
                onClick={() => { room.dispatch({ type: 'comodin', id: pick }); setPick(null); }}>Jugar</Btn>
            </div>
          </div>
        )}
      </Modal>
      <RulesModal open={rules} onClose={() => setRules(false)} />
      <Modal open={leave} onClose={() => setLeave(false)}>
        <h2 className="display">¿Salir de la partida?</h2>
        <p>{local ? 'La partida se borra de este dispositivo.' : room.role === 'host' ? 'Si salís, la sala se cierra para los dos.' : 'Podés volver a entrar con el mismo código.'}</p>
        <div className="actions" style={{ marginTop: 16, maxWidth: 'none' }}>
          <Btn onClick={() => setLeave(false)}>Seguir jugando</Btn>
          <Btn kind="primary" onClick={onLeave}>Salir</Btn>
        </div>
      </Modal>
    </div>
  );
}

/** Modo local: aviso de tinta para pasarse el dispositivo cuando cambia el turno. */
function Handoff({ state }: { state: State }) {
  const [show, setShow] = useState<string | null>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (state.phase !== 'turn') return;
    setShow(state.players[state.turn]!.name);
    setTimeout(() => sfx.swish(), 250);
    const t = setTimeout(() => setShow(null), 1900);
    return () => clearTimeout(t);
  }, [state.turn, state.round]);
  const blob = useMemo(() => blobPath(state.round + 40, 50, 50, 44, 0.14, 12), [state.round]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="handoff" onClick={() => setShow(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.25 } }}>
          <motion.div className="handoff-in" initial={{ scale: 0, rotate: -25 }} animate={{ scale: 1, rotate: -3 }} exit={{ scale: 0.4, rotate: 20 }}
            transition={{ type: 'spring', stiffness: 260, damping: 16 }}>
            <svg viewBox="0 0 100 100"><path d={blob} fill="var(--ink)" /></svg>
            <div className="handoff-tx">
              <div style={{ fontSize: 34, fontFamily: 'DejaVu Sans, system-ui' }}>⇄</div>
              <div className="eyebrow" style={{ marginTop: 6 }}>Pasale el dispositivo a</div>
              <div className="display" style={{ fontSize: 44, lineHeight: 1.05 }}>{show}</div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function PlayerPanel({ state, p, me, online, local }: { state: State; p: P; me: P; online: boolean; local?: boolean }) {
  const pl = state.players[p]!;
  const active = state.turn === p && (state.phase === 'turn' || state.phase === 'card');
  return (
    <motion.div className={`sp ${active ? 'active' : ''}`} data-player={p} animate={{ scale: active ? 1.03 : 1, rotate: active ? (p === 0 ? -1 : 1) : 0 }}>
      <div className="sp-top">
        <span className="nm">
          {!local && <span className={`online ${online ? 'on' : ''}`} data-tip={online ? 'Conectado/a.' : 'Desconectado/a. Esperando que vuelva.'} />}
          {pl.name}{p === me && !local ? ' (vos)' : ''}
        </span>
        <motion.span className="sc" key={pl.score} data-tip={`Puntos de ${pl.name}. Gana quien llegue primero a ${WIN}.`}
          initial={{ scale: 1.6, rotate: -10 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 12 }}>
          {pl.score}<small>/{WIN}</small>
        </motion.span>
      </div>
      <div className="bar" data-tip={`Camino a ${WIN}. La marca es el ${UNLOCK}: ahí se abre el mazo Oscuro.`}>
        <motion.i animate={{ width: `${Math.min(100, (pl.score / WIN) * 100)}%` }} transition={{ type: 'spring', stiffness: 120, damping: 18 }} />
        <b style={{ left: `${(UNLOCK / WIN) * 100}%` }} />
      </div>
      <div className="sp-meta">
        <span data-tip={`Pases: ${pl.pases}. Sirven para saltear una carta sin penalidad.`}>{pl.pases ? '✕'.repeat(pl.pases) : 'sin pases'}</span>
        <span data-tip={`Comodines en la mano: ${pl.hand.length}.`}>✦{pl.hand.length}</span>
      </div>
    </motion.div>
  );
}

function CardOverlay({ state, me, room, local, offset }: { state: State; me: P; room: GameRoom; local: boolean; offset: number }) {
  const c = state.card;
  const splash = useMemo(() => blobPath(c ? c.idx + 30 : 1, 50, 50, 46, 0.22, 11), [c?.idx]);
  const splashB = useMemo(() => blobPath(c ? c.idx + 77 : 2, 50, 50, 47, 0.26, 11), [c?.idx]);
  if (!c) return <AnimatePresence />;
  const pts = (LEVELS[c.level].pts + (c.mods.blackout ? 1 : 0)) * (c.mods.double ? 2 : 1);
  // Cuanto más vale la carta, más intensos los efectos: 0 = Claro, 1 = Penumbra, 2 = Oscura (o 4+ puntos).
  const tier = c.level === 'oscuro' || pts >= 4 ? 2 : c.level === 'penumbra' ? 1 : 0;
  const T = TIERS[tier];
  const doer = state.players[c.doer]!.name;
  const target = state.players[c.doer === 0 ? 1 : 0]!.name;
  const mine = c.doer === me && !local;
  const sos = !!cardAt(c.level, c.idx).sos;
  return (
    <AnimatePresence>
      {state.phase === 'card' && (
        <motion.div className={`overlay tier-${tier} ${sos ? 'sos-active' : ''} ${c.mods.blackout ? 'blackout' : ''}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { delay: 0.15 } }}>
          <CardFx tier={tier} seed={c.idx} />
          <motion.div className={`value-stamp t${tier} ${sos ? 'pink' : ''}`} key={'stamp' + c.level + c.idx}
            initial={{ scale: 3, rotate: -25, opacity: 0 }} animate={{ scale: 1, rotate: -4, opacity: 1 }}
            transition={{ delay: T.hit, type: 'spring', stiffness: 520, damping: 16 }}
            data-tip={['Carta suave: vale 1 punto.', 'Carta picante: vale 2 puntos.', 'La carta que más vale. Si la cumplís, sumás todo esto.'][tier]}>
            <span className="vs-sym">{LEVELS[c.level].sym}</span>
            <span className="vs-name">{sos ? 'Sos mía/o…' : tier === 2 && c.level !== 'oscuro' ? 'Alto valor' : LEVELS[c.level].name}</span>
            <span className="vs-pts">{pts} {pts === 1 ? 'punto' : 'puntos'}{c.mods.double ? ' · ×2' : ''}</span>
          </motion.div>

          <motion.div className="who-banner" initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }}
            data-tip="La carta la cumple quien la sacó, salvo que haya jugado Delegar o Espejo.">
            {c.mods.mirror ? (
              <><span className="wb-l">La cumplen</span><b>los dos</b></>
            ) : (
              <>
                <span className="wb-l">{mine ? 'La cumplís' : 'La cumple'}</span><b>{mine ? 'vos' : doer}</b>
                <span className="wb-arrow">→</span><span className="wb-l">para</span><b>{target}</b>
              </>
            )}
          </motion.div>

          <div style={{ position: 'relative' }}>
            <motion.svg viewBox="0 0 100 100" style={{ position: 'absolute', inset: '-18%', width: '136%', height: '136%', overflow: 'visible', zIndex: 0 }}
              initial={{ scale: 0, rotate: -30 }} animate={{ scale: T.splashPulse, rotate: 0 }}
              exit={{ scale: 0 }}
              transition={{ scale: { duration: T.beat, repeat: Infinity, delay: T.hit + 0.15 }, rotate: { duration: 0.4 } }}>
              <path d={splashB} fill="none" stroke={T.ring} strokeWidth={1.3} opacity={0.6} transform="rotate(12 50 50) scale(1.08) translate(-3.7 -3.7)" />
              <path d={splash} fill={T.splash} stroke={T.ring} strokeWidth={tier === 0 ? 2.2 : 2} />
            </motion.svg>
            <motion.div key={c.level + c.idx} style={{ perspective: 1200, position: 'relative', zIndex: 1 }}
              initial={{ y: 260, rotate: -14, scale: 0.6 }} animate={{ y: 0, rotate: c.idx % 2 ? 1.5 : -1.5, scale: 1 }}
              exit={{ y: -320, rotate: 18, opacity: 0, transition: { duration: 0.35 } }} transition={{ type: 'spring', stiffness: 200, damping: 18 }}>
              <motion.div style={{ transformStyle: 'preserve-3d', position: 'relative' }}
                initial={{ rotateY: 180 }} animate={{ rotateY: 0 }} transition={{ delay: tier === 2 ? 0.3 : 0.25, duration: tier === 2 ? 0.9 : 0.6, ease: [0.5, 0, 0.2, 1] }}>
                <motion.div style={{ backfaceVisibility: 'hidden' }} animate={T.shake} transition={{ duration: tier === 0 ? 3 : 0.35, repeat: Infinity, repeatDelay: tier === 0 ? 0 : T.beat - 0.35, delay: T.hit + 0.15, ease: 'easeInOut' }}>
                  <LevelCardView level={c.level} idx={c.idx} className={`big-card glow-${tier}`} extra={c.mods.blackout ? 1 : 0} />
                </motion.div>
                <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
                  <CardBack kind={c.level} style={{ borderRadius: 18 }} />
                </div>
              </motion.div>
            </motion.div>
          </div>
          <CardNotes state={state} />
          <CardActions state={state} me={me} room={room} local={local} offset={offset} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Intensidad de los efectos según el valor de la carta. `hit` = segundo del golpe fuerte del sonido. */
const TIERS = [
  { hit: 0.2, beat: 2.4, splash: 'var(--paper)', ring: 'var(--ink)', splashPulse: [1, 1.03, 1], shake: { y: [0, -5, 0], rotate: [0, 0.6, 0] } },
  { hit: 0.6, beat: 1.4, splash: 'var(--ink)', ring: 'var(--paper)', splashPulse: [1, 1.05, 1, 1.02, 1], shake: { rotate: [0, -0.5, 0.4, 0], x: [0, -1, 1, 0] } },
  { hit: 1.15, beat: 1.0, splash: 'var(--ink)', ring: 'var(--paper)', splashPulse: [1, 1.07, 1, 1.04, 1], shake: { rotate: [0, -0.8, 0.6, -0.4, 0], x: [0, -1.5, 1.5, -1, 0] } },
];

/** Fondo animado de la carta: destello en el golpe, viñeta que late y partículas que suben. */
function CardFx({ tier, seed }: { tier: number; seed: number }) {
  const T = TIERS[tier];
  const count = [14, 18, 22][tier];
  const parts = useMemo(() => Array.from({ length: count }, (_, i) => {
    const r = Math.sin(seed * 31 + i * 97) * 10000;
    const f = r - Math.floor(r);
    const g = (Math.sin(seed * 7 + i * 13) + 1) / 2;
    // Claro: motas de tinta. Penumbra: mitad tinta, mitad papel. Oscura: ceniza clara.
    const ink = tier === 0 ? true : tier === 1 ? i % 2 === 0 : false;
    return { x: f * 100, size: 2 + g * (tier === 0 ? 4 : 5), dur: (tier === 0 ? 7 : 5) + g * 6, delay: f * 5, drift: (g - 0.5) * 60, ink };
  }), [seed, tier, count]);
  return (
    <div className={`card-fx fx-${tier}`} aria-hidden>
      <motion.div className="fx-flash" initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0, [0.35, 0.7, 0.9][tier], 0] }}
        transition={{ duration: T.hit + 0.35, times: [0, T.hit / (T.hit + 0.35), (T.hit + 0.04) / (T.hit + 0.35), 1] }} />
      <motion.div className="fx-vignette" animate={{ opacity: [0.7, 1, 0.7] }} transition={{ duration: T.beat, repeat: Infinity, delay: T.hit + 0.15 }} />
      {parts.map((p, i) => (
        <motion.span key={i} className={`ash ${p.ink ? 'ink' : ''}`} style={{ left: `${p.x}%`, width: p.size, height: p.size }}
          initial={{ y: '105vh', opacity: 0 }} animate={{ y: '-10vh', x: p.drift, opacity: [0, 0.8, 0.8, 0] }}
          transition={{ duration: p.dur, delay: p.delay, repeat: Infinity, ease: 'linear' }} />
      ))}
    </div>
  );
}

function CardNotes({ state }: { state: State }) {
  const c = state.card!;
  const n = (p: P) => state.players[p]!.name;
  const notes: string[] = [];
  if (c.mods.delegate) notes.push(`Delegada: la cumple ${n(c.doer)} y los puntos son para ${n(c.owner)}.`);
  if (c.mods.mirror) notes.push('Espejo: la cumplen los dos y los dos suman.');
  if (c.mods.double) notes.push('Doble: vale el doble.');
  if (c.mods.blackout) notes.push('Apagón: apaguen la luz. Vale 1 punto extra.');
  if (!notes.length) return null;
  return <div className="note">{notes.map((t) => <div key={t}>{t}</div>)}</div>;
}

function CardActions({ state, me, room, local, offset }: { state: State; me: P; room: GameRoom; local: boolean; offset: number }) {
  const c = state.card!;
  const doer = state.players[c.doer]!;
  const isDoer = c.doer === me;
  const info = cardAt(c.level, c.idx);
  const isTruth = info.k === 'V';
  const hasEscudo = doer.hand.includes(C.ESCUDO);
  const pts = LEVELS[c.level].pts;
  const d = (a: Parameters<GameRoom['dispatch']>[0]) => () => room.dispatch(a);
  return (
    <motion.div className="actions" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.7 } }}>
      {info.secs ? <PoseTimer card={c} offset={offset} onStart={d({ type: 'timer' })} /> : null}
      {isDoer ? (
        <>
          <Btn kind="primary" className="full" data-tip="Tocalo cuando hayas cumplido la carta: sumás los puntos." onClick={d({ type: 'resolve', how: 'done' })}>¡Cumplido!</Btn>
          <Btn small disabled={doer.pases <= 0} data-tip="Salteás la carta sin perder nada. Gastás uno de tus 3 pases." onClick={d({ type: 'resolve', how: 'pase' })}>Pase ({doer.pases})</Btn>
          <Btn small data-tip="No la cumplís y tu pareja se lleva los puntos." onClick={d({ type: 'resolve', how: 'reject' })}>Rechazar (+{pts} al otro)</Btn>
          {hasEscudo && <Btn small className="full" data-tip="Gastás el comodín Escudo y salteás la carta sin penalidad." onClick={d({ type: 'resolve', how: 'escudo' })}>✦ Usar Escudo</Btn>}
          {local && isTruth && <Btn small className="full" data-tip={`Si ${state.players[c.doer === 0 ? 1 : 0]!.name} cree que no fue sincero/a, se saca otra carta del mismo nivel.`} onClick={d({ type: 'otra' })}>No te creo: otra carta</Btn>}
        </>
      ) : (
        <>
          <div className="note full" style={{ fontWeight: 700 }}>Le toca a {doer.name}. <Dots /></div>
          {isTruth && <Btn small className="full" data-tip="Si creés que no fue sincero/a, le toca sacar otra carta del mismo nivel." onClick={d({ type: 'otra' })}>No te creo: otra carta</Btn>}
        </>
      )}
      <Btn small className="full" data-tip="Palabra de seguridad. Cancela la carta para los dos, sin perder puntos y sin preguntas." onClick={d({ type: 'luz' })} style={{ borderStyle: 'dashed' }}>☼ Luz (cancelar carta)</Btn>
    </motion.div>
  );
}

function OrdersBar({ state, me, room }: { state: State; me: P; room: GameRoom }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!state.orders) return; const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, [state.orders]);
  const o = state.orders;
  const left = o ? Math.max(0, o.until - now) : 0;
  const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);
  return (
    <AnimatePresence>
      {o && (
        <motion.div className="panel dark orders" initial={{ y: 140 }} animate={{ y: 0 }} exit={{ y: 160 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }}>
          <div style={{ flex: 1 }}>
            <div className="eyebrow" style={{ fontSize: 10 }}>A tus órdenes</div>
            <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>
              {o.by === me ? `${state.players[other(me)]!.name} cumple todo lo que pidas` : `Cumplí todo lo que pida ${state.players[o.by]!.name}`}
            </div>
          </div>
          <span className="t">{left > 0 ? `${mm}:${String(ss).padStart(2, '0')}` : '¡Tiempo!'}</span>
          {o.by === me && <Btn small data-tip="Termina «A tus órdenes» y seguís con tu turno." onClick={() => room.dispatch({ type: 'endOrders' })}>Listo</Btn>}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* =================== FINAL =================== */
export function Final({ state, me, room, onLeave }: { state: State; me: P; room: GameRoom; onLeave: () => void }) {
  const w = state.winner!;
  const winner = state.players[w]!;
  const iWon = w === me;
  const local = room.role === 'local';
  const blob = useMemo(() => blobPath(77, 50, 50, 44, 0.2, 12), []);
  return (
    <div className="col final">
      <motion.div className="winner-row" {...stagger(0)}>
        <div className="winner-blob">
          <motion.svg viewBox="0 0 100 100" initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 140, damping: 11 }}>
            <path d={blob} fill="var(--ink)" />
          </motion.svg>
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.35, type: 'spring', stiffness: 400, damping: 12 }}>♛</motion.span>
        </div>
        <div>
          <div className="eyebrow">{iWon && !local ? 'Ganaste' : 'Ganó'}</div>
          <div className="display winner-name">{winner.name}</div>
          <div className="winner-score">{state.players[0]!.name} {state.players[0]!.score} — {state.players[1]!.score} {state.players[1]!.name}</div>
        </div>
      </motion.div>

      {state.phase === 'deseo' ? (
        <>
          <motion.div className="center" {...stagger(1)}>
            <h2 className="display" style={{ fontSize: 30, lineHeight: 1.05 }}>{iWon ? (local ? `${winner.name}, elegí tu Deseo` : 'Elegí tu Deseo') : `${winner.name} elige su Deseo`}</h2>
            <p className="muted" style={{ fontSize: 14, marginTop: 4 }}>{iWon ? 'Atrapá un corazón. No sabés cuál te toca.' : 'Mirá cómo atrapa uno de los corazones…'}</p>
          </motion.div>
          <HeartField canPick={iWon} onPick={(idx) => room.dispatch({ type: 'deseo', idx })} />
        </>
      ) : (
        <>
          <div className="deseo-reveal">
            <FloatingHearts count={9} />
            <motion.div style={{ perspective: 1000, position: 'relative', zIndex: 2 }} initial={{ y: 200, opacity: 0, scale: 0.4 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ delay: 0.2, type: 'spring', stiffness: 160, damping: 14 }}>
              <motion.div initial={{ rotateY: 180 }} animate={{ rotateY: 0 }} transition={{ delay: 0.55, duration: 0.8 }} style={{ transformStyle: 'preserve-3d', position: 'relative' }}>
                <div style={{ backfaceVisibility: 'hidden' }}><NamedCardView kind="deseo" idx={state.deseo!} className="final-card" /></div>
                <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}><CardBack kind="deseo" /></div>
              </motion.div>
            </motion.div>
          </div>
          <motion.p className="center" style={{ fontWeight: 600, fontSize: 14 }} {...stagger(3)}>Se cumple esta noche o, como mucho, en 7 días.</motion.p>
          <motion.div className="actions" style={{ alignSelf: 'center' }} {...stagger(4)}>
            <Btn data-tip="Cierra la sala y volvés al inicio." onClick={onLeave}>Salir</Btn>
            <Btn kind="primary" data-tip="Otra partida con los puntajes en cero." onClick={() => room.dispatch({ type: 'rematch' })}>Revancha</Btn>
          </motion.div>
        </>
      )}
    </div>
  );
}

const HEART = 'M50 88 C 20 66, 4 48, 8 28 C 12 10, 36 6, 50 24 C 64 6, 88 10, 92 28 C 96 48, 80 66, 50 88 Z';

/** Corazones de tinta flotando. Cada uno esconde un Deseo; al tocarlo se elige. */
function HeartField({ canPick, onPick }: { canPick: boolean; onPick: (idx: number) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  // Cada corazón guarda un Deseo distinto, mezclado al azar en cada partida.
  const perm = useMemo(() => {
    const a = DESEO.map((_, i) => i);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }, []);
  const hearts = useMemo(() => {
    const n = DESEO.length, cols = 3, rows = Math.ceil(n / cols);
    return Array.from({ length: n }, (_, i) => {
      const r = (k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
      const col = i % cols, row = Math.floor(i / cols);
      return {
        left: ((col + 0.5 + (r(1) - 0.5) * 0.55) / cols) * 100,
        top: ((row + 0.5 + (r(2) - 0.5) * 0.45) / rows) * 100,
        size: 54 + r(3) * 26,
        dx: 10 + r(4) * 18, dy: 10 + r(5) * 16,
        dur: 3.2 + r(6) * 2.6, delay: r(7) * 2,
        light: r(8) > 0.72,
      };
    });
  }, []);
  const choose = (i: number) => {
    if (!canPick || picked !== null) return;
    setPicked(i);
    setTimeout(() => onPick(perm[i]), 1100);
  };
  return (
    <motion.div className="heart-field" {...stagger(2)}>
      {hearts.map((h, i) => {
        const isPicked = picked === i;
        const gone = picked !== null && !isPicked;
        return (
          <motion.button key={i} className={`heart ${h.light ? 'light' : ''}`} disabled={!canPick || picked !== null}
            aria-label="Elegir este corazón" data-tip={canPick ? 'Tocá para quedarte con este Deseo' : undefined}
            style={{ left: `${h.left}%`, top: `${h.top}%`, width: h.size, height: h.size, zIndex: isPicked ? 10 : 1 }}
            initial={{ scale: 0, opacity: 0 }}
            animate={isPicked
              ? { scale: [1, 1.5, 1.25, 2.4], rotate: [0, -12, 10, 0], x: 0, y: 0, opacity: [1, 1, 1, 0] }
              : gone
                ? { scale: 0.2, opacity: 0, y: -120 }
                : { scale: 1, opacity: 1, x: [0, h.dx, -h.dx * 0.6, 0], y: [0, -h.dy, h.dy * 0.7, 0], rotate: [0, 8, -6, 0] }}
            transition={isPicked
              ? { duration: 1.1, times: [0, 0.3, 0.6, 1] }
              : gone
                ? { duration: 0.5, delay: (i % 5) * 0.04 }
                : { duration: h.dur, delay: h.delay, repeat: Infinity, ease: 'easeInOut', scale: { delay: 0.2 + i * 0.04, type: 'spring', stiffness: 260, damping: 12 }, opacity: { delay: 0.2 + i * 0.04 } }}
            whileHover={canPick && picked === null ? { scale: 1.18 } : undefined}
            whileTap={canPick && picked === null ? { scale: 0.85 } : undefined}
            onClick={() => choose(i)}>
            <svg viewBox="0 0 100 100"><path d={HEART} /></svg>
          </motion.button>
        );
      })}
    </motion.div>
  );
}

/** Corazoncitos que suben detrás del Deseo revelado. */
function FloatingHearts({ count }: { count: number }) {
  const items = useMemo(() => Array.from({ length: count }, (_, i) => ({ x: (i / count) * 100 + 5, s: 14 + (i * 7) % 18, d: 4 + (i * 1.3) % 3, delay: (i * 0.7) % 3 })), [count]);
  return (
    <div className="floating-hearts" aria-hidden>
      {items.map((h, i) => (
        <motion.svg key={i} viewBox="0 0 100 100" style={{ left: `${h.x}%`, width: h.s, height: h.s }}
          initial={{ y: 40, opacity: 0 }} animate={{ y: -320, opacity: [0, 0.9, 0], rotate: [0, 15, -10] }}
          transition={{ duration: h.d, delay: h.delay, repeat: Infinity, ease: 'easeOut' }}>
          <path d={HEART} />
        </motion.svg>
      ))}
    </div>
  );
}
