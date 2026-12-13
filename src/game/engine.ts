import { CLARO, PENUMBRA, OSCURO, COMODIN, DESEO, SOS } from './cards';

export type Level = 'claro' | 'penumbra' | 'oscuro';
export type P = 0 | 1;
export type Phase = 'lobby' | 'pacto' | 'quien' | 'ruleta' | 'shot' | 'turn' | 'card' | 'deseo' | 'final';

export const LEVELS: Record<Level, { name: string; pts: number; tag: string; sym: string }> = {
  claro: { name: 'Claro', pts: 1, tag: 'Suave', sym: '○' },
  penumbra: { name: 'Penumbra', pts: 2, tag: 'Picante', sym: '◐' },
  oscuro: { name: 'Oscuro', pts: 3, tag: '+18', sym: '●' },
};
export const DECK_TEXT = { claro: CLARO, penumbra: PENUMBRA, oscuro: OSCURO };
/** Las cartas de la expansión «Sos mía/o…» viven en el mazo Oscuro con índice SOS_BASE + n. */
export const SOS_BASE = 100;
export interface AnyCard { k: 'V' | 'R' | 'P'; t: string; pose?: string; secs?: number; sos?: boolean }
export function cardAt(level: Level, idx: number): AnyCard {
  if (level === 'oscuro' && idx >= SOS_BASE) { const c = SOS[idx - SOS_BASE]; return { k: 'P', t: c.t, pose: c.pose, secs: c.secs, sos: true }; }
  return DECK_TEXT[level][idx];
}

export interface Options { alcohol: boolean; sos: boolean }
export const DEFAULT_OPTS: Options = { alcohol: false, sos: false };
/** Con alcohol: cada cuántos turnos gira la ruleta del shot. 4 = cada 2 rondas. */
export const SHOT_EVERY = 4;
export const SHOT_MS = 7600;
/** Gajos de la ruleta del shot: 0 y 1 son los jugadores. */
export const SHOT_SEGMENTS: (0 | 1 | 'both' | 'none')[] = [0, 1, 0, 1, 'both', 0, 1, 'none'];
export const WIN = 21;
export const UNLOCK = 8;
/** Cada cuántos turnos (sumando los dos jugadores) hay Ronda Comodín. 6 = cada 3 rondas. */
export const RULETA_EVERY = 6;
/** Duración de la animación de la ruleta; después el anfitrión sigue solo. */
export const RULETA_MS = 10500;

// Índices de comodines (ver cards.ts)
export const C = { ROBO: 0, ESCUDO: 1, DELEGAR: 2, DOBLE: 3, ESPEJO: 4, PRENDA: 5, ORDENES: 6, APAGON: 7, MONEDA: 8 };

export interface Player {
  name: string;
  score: number;
  pases: number;
  hand: number[];
  accepted: boolean;
  connected: boolean;
}

export interface Mods { double: boolean; delegate: boolean; mirror: boolean; blackout: boolean }

export interface CurrentCard {
  level: Level;
  idx: number;
  doer: P;       // quién la cumple
  owner: P;      // de quién es el turno
  mods: Mods;
  /** Cartas de pose: cuándo arrancó el temporizador (hora del anfitrión). */
  timerAt?: number;
}

export interface GameEvent {
  id: number;
  kind: 'score' | 'unlock' | 'coin' | 'comodin' | 'luz' | 'otra' | 'start' | 'pase' | 'reject' | 'draw' | 'deseo' | 'orders' | 'ruleta' | 'shot' | 'timer';
  scores?: { p: P; delta: number }[];
  text?: string;
  coin?: 'cara' | 'ceca';
  by?: P;
  /** Para los sonidos: cómo se resolvió la carta y de qué nivel era, o qué comodín se jugó. */
  how?: 'done' | 'reject' | 'pase' | 'escudo';
  level?: Level;
  cid?: number;
}

export interface State {
  v: 1;
  code: string;
  phase: Phase;
  players: [Player, Player | null];
  turn: P;
  decks: Record<Level | 'comodin', number[]>;
  discard: Record<Level | 'comodin', number[]>;
  unlocked: boolean;
  card: CurrentCard | null;
  mods: [Mods, Mods];
  orders: { by: P; until: number } | null;
  winner: P | null;
  deseo: number | null;
  event: GameEvent | null;
  round: number;
  /** Ronda Comodín en curso: resultado de cada jugador, en el orden en que giran. */
  ruleta: { order: [P, P]; results: [number, number]; n: number; at: number } | null;
  /** Ruleta del shot en curso (solo con alcohol). `result` es el índice del gajo. */
  shot: { n: number; at: number; result: number } | null;
  opts: Options;
  /** Hora del anfitrión al enviar el estado, para sincronizar relojes. */
  now?: number;
}

export type Action =
  | { type: 'accept' }
  | { type: 'first'; p: P }
  | { type: 'draw'; level: Level }
  | { type: 'resolve'; how: 'done' | 'pase' | 'reject' | 'escudo' }
  | { type: 'luz' }
  | { type: 'otra' }
  | { type: 'comodin'; id: number }
  | { type: 'endOrders' }
  | { type: 'deseo'; idx: number | 'random' }
  | { type: 'rematch' }
  | { type: 'ruletaDone'; n: number }
  | { type: 'shotDone'; n: number }
  | { type: 'timer' };

const noMods = (): Mods => ({ double: false, delegate: false, mirror: false, blackout: false });
const other = (p: P): P => (p === 0 ? 1 : 0);

function shuffle(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newPlayer(name: string): Player {
  return { name, score: 0, pases: 3, hand: [], accepted: false, connected: true };
}

function freshDecks(opts: Options = DEFAULT_OPTS) {
  const osc = Array.from({ length: OSCURO.length }, (_, i) => i).concat(opts.sos ? SOS.map((_, i) => SOS_BASE + i) : []);
  for (let i = osc.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [osc[i], osc[j]] = [osc[j], osc[i]]; }
  return {
    decks: { claro: shuffle(CLARO.length), penumbra: shuffle(PENUMBRA.length), oscuro: osc, comodin: shuffle(COMODIN.length) },
    discard: { claro: [], penumbra: [], oscuro: [], comodin: [] } as Record<Level | 'comodin', number[]>,
  };
}

export function createState(code: string, hostName: string, opts: Options = DEFAULT_OPTS): State {
  return {
    v: 1, code, phase: 'lobby',
    players: [newPlayer(hostName), null],
    turn: 0, ...freshDecks(opts), unlocked: false, card: null,
    mods: [noMods(), noMods()], orders: null, winner: null, deseo: null, event: null, round: 0, ruleta: null,
    shot: null, opts: { ...opts },
  };
}

let evId = Date.now();
const ev = (e: Omit<GameEvent, 'id'>): GameEvent => ({ id: ++evId, ...e });

function drawFrom(s: State, deck: Level | 'comodin'): number {
  if (s.decks[deck].length === 0) {
    const d = s.discard[deck];
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    s.decks[deck] = d; s.discard[deck] = [];
  }
  return s.decks[deck].pop()!;
}

function addScore(s: State, list: { p: P; delta: number }[]) {
  for (const { p, delta } of list) {
    const pl = s.players[p]!;
    pl.score = Math.max(0, pl.score + delta);
  }
}

function startGame(s: State) {
  s.players.forEach((pl) => { if (pl) { pl.score = 0; pl.pases = 3; pl.hand = []; } });
  s.opts = s.opts ?? { ...DEFAULT_OPTS };
  Object.assign(s, freshDecks(s.opts));
  s.shot = null;
  s.unlocked = false; s.card = null; s.mods = [noMods(), noMods()]; s.orders = null;
  s.winner = null; s.deseo = null; s.round = 0;
}

/** Revisa desbloqueo y victoria. Devuelve true si terminó la partida. */
function afterScore(s: State): boolean {
  const a = s.players[0]!.score, b = s.players[1]!.score;
  if (a >= WIN || b >= WIN) {
    s.winner = a === b ? s.turn : a > b ? 0 : 1;
    s.phase = 'deseo';
    s.card = null;
    s.orders = null;
    return true;
  }
  return false;
}

function maybeUnlock(s: State, prev: GameEvent): GameEvent {
  if (!s.unlocked && Math.max(s.players[0]!.score, s.players[1]!.score) >= UNLOCK) {
    s.unlocked = true;
    return ev({ ...prev, kind: 'unlock', text: prev.text });
  }
  return prev;
}

let ruletaN = 0;
/** Arranca una Ronda Comodín: cada jugador gira la ruleta (el resultado lo decide el anfitrión). */
function startRuleta(s: State) {
  const spin = () => Math.floor(Math.random() * COMODIN.length);
  s.ruleta = { order: [s.turn, other(s.turn)], results: [spin(), spin()], n: ++ruletaN + Date.now() % 100000, at: Date.now() };
  s.phase = 'ruleta';
  s.event = ev({ kind: 'ruleta' });
}

/** Con alcohol: gira la ruleta del shot (el resultado lo decide el anfitrión). */
function startShot(s: State) {
  s.shot = { n: ++ruletaN + Date.now() % 100000, at: Date.now(), result: Math.floor(Math.random() * SHOT_SEGMENTS.length) };
  s.phase = 'shot';
}
const shotDue = (s: State) => !!s.opts?.alcohol && s.round > 0 && s.round % SHOT_EVERY === 0;

function endTurn(s: State) {
  if (s.card) s.discard[s.card.level].push(s.card.idx);
  s.card = null;
  s.turn = other(s.turn);
  s.round++;
  s.phase = 'turn';
  // Si coinciden, primero la Ronda comodín y después el shot.
  if (s.round % RULETA_EVERY === 0) startRuleta(s);
  else if (shotDue(s)) startShot(s);
}

/** Turnos que faltan para la próxima ruleta del shot. */
export function turnsToShot(s: State): number {
  return SHOT_EVERY - (s.round % SHOT_EVERY);
}

/** Turnos que faltan para la próxima Ronda Comodín. */
export function turnsToRuleta(s: State): number {
  return RULETA_EVERY - (s.round % RULETA_EVERY);
}

/** Aplica una acción hecha por el jugador `by`. Devuelve el nuevo estado o null si no es válida. */
export function apply(prev: State, a: Action, by: P): State | null {
  const s: State = structuredClone(prev);
  const me = s.players[by];
  const opp = s.players[other(by)];
  if (!me) return null;

  switch (a.type) {
    case 'accept': {
      if (s.phase !== 'pacto') return null;
      me.accepted = true;
      if (opp?.accepted) s.phase = 'quien';
      return s;
    }
    case 'first': {
      if (s.phase !== 'quien') return null;
      startGame(s);
      s.turn = a.p;
      startRuleta(s);
      return s;
    }
    case 'draw': {
      if (s.phase !== 'turn' || s.turn !== by || s.orders) return null;
      if (a.level === 'oscuro' && !s.unlocked) return null;
      const mods = s.mods[by];
      s.mods[by] = noMods();
      s.card = { level: a.level, idx: drawFrom(s, a.level), owner: by, doer: mods.delegate ? other(by) : by, mods };
      s.phase = 'card';
      s.event = ev({ kind: 'draw', by });
      return s;
    }
    case 'resolve': {
      const c = s.card;
      if (s.phase !== 'card' || !c || c.doer !== by) return null;
      const doer = s.players[c.doer]!;
      const pts = (LEVELS[c.level].pts + (c.mods.blackout ? 1 : 0)) * (c.mods.double ? 2 : 1);
      let e: GameEvent;
      if (a.how === 'done') {
        const list: { p: P; delta: number }[] = [{ p: c.owner, delta: pts }];
        if (c.mods.mirror) list.push({ p: other(c.owner), delta: LEVELS[c.level].pts });
        addScore(s, list);
        e = ev({ kind: 'score', scores: list, by, how: 'done', level: c.level });
      } else if (a.how === 'pase') {
        if (doer.pases <= 0) return null;
        doer.pases--;
        e = ev({ kind: 'pase', by, text: `${doer.name} usó un Pase`, how: 'pase', level: c.level });
      } else if (a.how === 'escudo') {
        const i = doer.hand.indexOf(C.ESCUDO);
        if (i < 0) return null;
        doer.hand.splice(i, 1);
        s.discard.comodin.push(C.ESCUDO);
        e = ev({ kind: 'comodin', by, text: `${doer.name} se cubrió con el Escudo`, how: 'escudo', cid: C.ESCUDO, level: c.level });
      } else {
        const to = other(c.doer);
        const list = [{ p: to, delta: LEVELS[c.level].pts }];
        addScore(s, list);
        e = ev({ kind: 'score', scores: list, by, text: `${doer.name} rechazó la carta`, how: 'reject', level: c.level });
      }
      if (afterScore(s)) { s.event = e; return s; }
      s.event = maybeUnlock(s, e);
      const ev0 = s.event;
      endTurn(s);
      // Si arranca la ruleta, conservamos el evento de puntos (la ruleta se dibuja por la fase).
      s.event = ev0;
      return s;
    }
    case 'luz': {
      if (s.phase !== 'card' || !s.card) return null;
      s.discard[s.card.level].push(s.card.idx);
      s.mods[s.card.owner] = s.card.mods; // los modificadores no se pierden
      s.card = null;
      s.phase = 'turn';
      s.event = ev({ kind: 'luz', by, text: `${me.name} dijo «Luz»` });
      return s;
    }
    case 'otra': {
      const c = s.card;
      if (s.phase !== 'card' || !c || c.doer === by) return null;
      if (cardAt(c.level, c.idx).k !== 'V') return null;
      s.discard[c.level].push(c.idx);
      c.idx = drawFrom(s, c.level);
      s.event = ev({ kind: 'otra', by, text: `${me.name} no te cree: otra carta` });
      return s;
    }
    case 'comodin': {
      if (s.phase !== 'turn' || s.turn !== by || s.orders) return null;
      const i = me.hand.indexOf(a.id);
      if (i < 0 || a.id === C.ESCUDO) return null;
      me.hand.splice(i, 1);
      s.discard.comodin.push(a.id);
      const m = s.mods[by];
      const name = COMODIN[a.id].n;
      let e: GameEvent = ev({ kind: 'comodin', by, text: `${me.name} jugó ${name}`, cid: a.id });
      switch (a.id) {
        case C.ROBO: {
          const take = Math.min(2, opp!.score);
          const list = [{ p: by, delta: take }, { p: other(by), delta: -take }];
          addScore(s, list);
          e = ev({ kind: 'score', scores: list, by, text: `${me.name} robó ${take} puntos`, cid: a.id });
          break;
        }
        case C.DELEGAR: m.delegate = true; break;
        case C.DOBLE: m.double = true; break;
        case C.ESPEJO: m.mirror = true; break;
        case C.APAGON: m.blackout = true; break;
        case C.PRENDA: {
          const list = [{ p: 0 as P, delta: 1 }, { p: 1 as P, delta: 1 }];
          addScore(s, list);
          e = ev({ kind: 'score', scores: list, by, text: 'Prenda en juego: los dos se quitan una', cid: a.id });
          break;
        }
        case C.ORDENES: {
          s.orders = { by, until: Date.now() + 3 * 60 * 1000 };
          e = ev({ kind: 'orders', by, text: `${opp!.name} queda a las órdenes de ${me.name}`, cid: a.id });
          break;
        }
        case C.MONEDA: {
          const cara = Math.random() < 0.5;
          const list = [{ p: cara ? by : other(by), delta: 3 }];
          addScore(s, list);
          e = ev({ kind: 'coin', coin: cara ? 'cara' : 'ceca', scores: list, by, cid: a.id });
          break;
        }
      }
      if (afterScore(s)) { s.event = e; return s; }
      s.event = maybeUnlock(s, e);
      return s;
    }
    case 'endOrders': {
      if (!s.orders) return null;
      s.orders = null;
      return s;
    }
    case 'deseo': {
      if (s.phase !== 'deseo' || s.winner !== by) return null;
      s.deseo = a.idx === 'random' ? Math.floor(Math.random() * DESEO.length) : a.idx;
      s.phase = 'final';
      s.event = ev({ kind: 'deseo', by });
      return s;
    }
    case 'ruletaDone': {
      if (s.phase !== 'ruleta' || !s.ruleta || s.ruleta.n !== a.n) return null;
      const r = s.ruleta;
      s.players[r.order[0]]!.hand.push(r.results[0]);
      s.players[r.order[1]]!.hand.push(r.results[1]);
      s.ruleta = null;
      s.phase = 'turn';
      s.event = s.round === 0 ? ev({ kind: 'start', by: s.turn }) : ev({ kind: 'comodin', text: 'Comodines repartidos' });
      if (shotDue(s)) startShot(s);
      return s;
    }
    case 'shotDone': {
      if (s.phase !== 'shot' || !s.shot || s.shot.n !== a.n) return null;
      const seg = SHOT_SEGMENTS[s.shot.result];
      const text = seg === 'both' ? '¡Shot para los dos!' : seg === 'none' ? 'Esta vez se salvaron' : `¡Shot para ${s.players[seg]!.name}!`;
      s.shot = null;
      s.phase = 'turn';
      s.event = ev({ kind: 'shot', text });
      return s;
    }
    case 'timer': {
      const c = s.card;
      if (s.phase !== 'card' || !c || c.timerAt || !cardAt(c.level, c.idx).secs) return null;
      c.timerAt = Date.now();
      s.event = ev({ kind: 'timer', by });
      return s;
    }
    case 'rematch': {
      if (s.phase !== 'final') return null;
      s.phase = 'quien';
      s.card = null;
      return s;
    }
  }
  return null;
}

/** Qué pantalla corresponde a cada fase. */
export function screenOf(s: State | null): string {
  if (!s) return 'home';
  if (s.phase === 'lobby') return 'lobby';
  if (s.phase === 'pacto' || s.phase === 'quien') return 'pacto';
  if (s.phase === 'deseo' || s.phase === 'final') return 'final';
  return 'game';
}
