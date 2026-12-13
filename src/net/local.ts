import { Action, apply, createState, newPlayer, Options, P, RULETA_MS, SHOT_MS, State } from '../game/engine';
import type { RoomSnapshot } from './room';

const KEY = 'cs-local';
const other = (p: P): P => (p === 0 ? 1 : 0);

/**
 * Partida en un solo dispositivo. Tiene la misma forma que Room, pero el estado vive acá
 * y cada acción se atribuye al jugador que corresponde según el momento del juego.
 */
export class LocalRoom {
  readonly role = 'local' as const;
  readonly code = 'LOCAL';
  readonly link = '';
  private listeners = new Set<() => void>();
  private ruletaTimer: number | undefined;
  snap: RoomSnapshot;

  private constructor(state: State) {
    this.snap = { state, me: this.perspective(state), status: 'open', error: null, partnerOnline: true };
    this.scheduleRuleta(state);
  }

  static start(a: string, b: string, opts?: Options): LocalRoom {
    const s = createState('LOCAL', a, opts);
    s.players[1] = newPlayer(b);
    s.phase = 'pacto';
    const r = new LocalRoom(s);
    r.save(s);
    return r;
  }

  static resume(): LocalRoom | null {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      return s ? new LocalRoom(s) : null;
    } catch { return null; }
  }

  subscribe(fn: () => void) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  /** Desde qué jugador se mira la pantalla: el que tiene que actuar ahora. */
  private perspective(s: State): P {
    if (s.phase === 'card' && s.card) return s.card.doer;
    if ((s.phase === 'deseo' || s.phase === 'final') && s.winner !== null) return s.winner;
    return s.turn;
  }

  /** Quién hace cada acción en una partida compartida. */
  private actor(s: State, a: Action): P {
    switch (a.type) {
      case 'draw': case 'comodin': return s.turn;
      case 'endOrders': return s.orders?.by ?? s.turn;
      case 'resolve': return s.card?.doer ?? s.turn;
      case 'otra': return other(s.card?.doer ?? s.turn);
      case 'deseo': return s.winner ?? 0;
      default: return 0;
    }
  }

  dispatch(a: Action) {
    const cur = this.snap.state!;
    let n: State | null;
    if (a.type === 'accept') {
      // En un solo dispositivo aceptan los dos juntos.
      n = apply(cur, a, 0);
      if (n) n = apply(n, a, 1) ?? n;
    } else {
      n = apply(cur, a, this.actor(cur, a));
    }
    if (!n) return;
    this.save(n);
    if ((n.ruleta && n.ruleta.n !== cur.ruleta?.n) || (n.shot && n.shot.n !== cur.shot?.n)) this.scheduleRuleta(n);
    this.snap = { ...this.snap, state: n, me: this.perspective(n) };
    this.listeners.forEach((f) => f());
  }

  private scheduleRuleta(s: State) {
    if (s.phase === 'ruleta' && s.ruleta) {
      const n = s.ruleta.n;
      clearTimeout(this.ruletaTimer);
      this.ruletaTimer = window.setTimeout(() => this.dispatch({ type: 'ruletaDone', n }), Math.max(300, s.ruleta.at + RULETA_MS - Date.now()));
    }
    if (s.phase === 'shot' && s.shot) {
      const n = s.shot.n;
      clearTimeout(this.ruletaTimer);
      this.ruletaTimer = window.setTimeout(() => this.dispatch({ type: 'shotDone', n }), Math.max(300, s.shot.at + SHOT_MS - Date.now()));
    }
  }

  private save(s: State) {
    localStorage.setItem(KEY, JSON.stringify(s));
    sessionStorage.setItem('cs-session', JSON.stringify({ role: 'local' }));
  }

  leave() {
    clearTimeout(this.ruletaTimer);
    localStorage.removeItem(KEY);
    sessionStorage.removeItem('cs-session');
  }
}

/** Lo que las pantallas necesitan de una sala, sea en red o local. */
export interface GameRoom {
  role: 'host' | 'guest' | 'local';
  dispatch(a: Action): void;
}
