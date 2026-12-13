import Peer, { DataConnection, PeerOptions } from 'peerjs';
import { Action, apply, createState, newPlayer, Options, P, RULETA_MS, SHOT_MS, State } from '../game/engine';

const PREFIX = 'claroscuro-v1-';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export type Status = 'idle' | 'connecting' | 'open' | 'waiting' | 'reconnecting' | 'error';

export interface RoomSnapshot {
  state: State | null;
  me: P | null;
  status: Status;
  error: string | null;
  partnerOnline: boolean;
  /** Diferencia entre el reloj de este dispositivo y el del anfitrión (ms). */
  offset?: number;
}

type Msg =
  | { t: 'hello'; name: string; clientId: string }
  | { t: 'action'; action: Action }
  | { t: 'state'; state: State }
  | { t: 'full' };

export function makeCode(): string {
  return Array.from({ length: 4 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
}

export function normalizeCode(c: string): string {
  return c.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
}

function clientId(): string {
  let id = localStorage.getItem('cs-client');
  if (!id) { id = crypto.randomUUID(); localStorage.setItem('cs-client', id); }
  return id;
}

function peerOptions(): PeerOptions {
  const env = import.meta.env;
  const ice: RTCIceServer[] = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  ];
  if (env.VITE_TURN_URL) ice.push({ urls: env.VITE_TURN_URL, username: env.VITE_TURN_USER, credential: env.VITE_TURN_PASS });
  const o: PeerOptions = { config: { iceServers: ice }, debug: 1 };
  if (env.VITE_PEER_HOST) {
    o.host = env.VITE_PEER_HOST;
    o.port = Number(env.VITE_PEER_PORT || 443);
    o.path = env.VITE_PEER_PATH || '/';
    o.secure = (env.VITE_PEER_SECURE ?? 'true') !== 'false';
  }
  return o;
}

/** Sala: el anfitrión guarda el estado oficial y lo reparte; el invitado envía acciones. */
export class Room {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private listeners = new Set<() => void>();
  private retryTimer: number | undefined;
  private guestClient: string | null = null;
  private dead = false;
  snap: RoomSnapshot = { state: null, me: null, status: 'idle', error: null, partnerOnline: false };

  constructor(public role: 'host' | 'guest', public code: string, private name: string) {
    // Al cerrar o recargar, liberamos el ID en el servidor para poder retomarlo enseguida.
    window.addEventListener('pagehide', () => { this.conn?.close(); this.peer?.destroy(); });
  }

  subscribe(fn: () => void) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  private set(p: Partial<RoomSnapshot>) { this.snap = { ...this.snap, ...p }; this.listeners.forEach((f) => f()); }

  // ---------------- ANFITRIÓN ----------------
  static host(name: string, code = makeCode(), opts?: Options): Room {
    const r = new Room('host', code, name);
    const saved = localStorage.getItem('cs-host-' + code);
    let state: State;
    if (saved) {
      state = JSON.parse(saved);
      r.guestClient = localStorage.getItem('cs-host-guest-' + code);
      if (state.players[1]) state.players[1].connected = false;
    } else {
      state = createState(code, name, opts);
    }
    r.set({ state, me: 0 });
    r.scheduleRuleta(state);
    r.startHost(0);
    return r;
  }

  private startHost(attempt: number) {
    if (this.dead) return;
    this.set({ status: attempt ? 'reconnecting' : 'connecting' });
    const peer = new Peer(PREFIX + this.code, peerOptions());
    this.peer = peer;
    peer.on('open', () => {
      this.set({ status: 'waiting', error: null });
      sessionStorage.setItem('cs-session', JSON.stringify({ role: 'host', code: this.code, name: this.name }));
    });
    peer.on('connection', (c) => this.onGuestConnection(c));
    peer.on('error', (err: any) => {
      if (err.type === 'unavailable-id') {
        // El servidor todavía recuerda el ID anterior (por ejemplo, tras recargar). Reintentamos.
        peer.destroy();
        if (attempt < 30) this.retryTimer = window.setTimeout(() => this.startHost(attempt + 1), 2500);
        else this.set({ status: 'error', error: 'Ese código ya está en uso. Creá otra sala.' });
      } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) {
        this.set({ status: 'reconnecting', error: 'Sin conexión con el servidor. Reintentando…' });
      }
    });
    peer.on('disconnected', () => {
      if (this.dead) return;
      this.set({ status: 'reconnecting' });
      setTimeout(() => !this.dead && peer.reconnect(), 1500);
    });
  }

  private onGuestConnection(c: DataConnection) {
    c.on('data', (raw) => {
      const m = raw as Msg;
      const st = this.snap.state!;
      if (m.t === 'hello') {
        const known = this.guestClient === m.clientId;
        if (st.players[1] && !known) { c.send({ t: 'full' }); setTimeout(() => c.close(), 300); return; }
        if (this.conn && this.conn !== c) this.conn.close();
        this.conn = c;
        this.guestClient = m.clientId;
        localStorage.setItem('cs-host-guest-' + this.code, m.clientId);
        const s: State = structuredClone(st);
        if (!s.players[1]) { s.players[1] = newPlayer(m.name || 'Invitado/a'); s.phase = 'pacto'; }
        else s.players[1].connected = true;
        this.commit(s);
        this.set({ partnerOnline: true });
      } else if (m.t === 'action' && c === this.conn) {
        this.dispatchAs(m.action, 1);
      }
    });
    c.on('close', () => {
      if (c !== this.conn) return;
      this.conn = null;
      const s = this.snap.state;
      if (s?.players[1]) { const n: State = structuredClone(s); n.players[1]!.connected = false; this.commit(n); }
      this.set({ partnerOnline: false });
    });
  }

  private ruletaTimer: number | undefined;
  /** La ruleta gira sola: el anfitrión reparte los comodines cuando termina la animación. */
  private scheduleRuleta(s: State) {
    if (this.role !== 'host') return;
    if (s.phase === 'ruleta' && s.ruleta) {
      const n = s.ruleta.n;
      clearTimeout(this.ruletaTimer);
      this.ruletaTimer = window.setTimeout(() => this.dispatchAs({ type: 'ruletaDone', n }, 0), Math.max(300, s.ruleta.at + RULETA_MS - Date.now()));
    }
    if (s.phase === 'shot' && s.shot) {
      const n = s.shot.n;
      clearTimeout(this.ruletaTimer);
      this.ruletaTimer = window.setTimeout(() => this.dispatchAs({ type: 'shotDone', n }, 0), Math.max(300, s.shot.at + SHOT_MS - Date.now()));
    }
  }

  private commit(s: State) {
    s.now = Date.now();
    if ((s.ruleta && s.ruleta.n !== this.snap.state?.ruleta?.n) || (s.shot && s.shot.n !== this.snap.state?.shot?.n)) this.scheduleRuleta(s);
    localStorage.setItem('cs-host-' + this.code, JSON.stringify(s));
    this.set({ state: s });
    if (this.conn?.open) this.conn.send({ t: 'state', state: s });
  }

  private dispatchAs(a: Action, by: P) {
    const cur = this.snap.state;
    if (!cur) return;
    const n = apply(cur, a, by);
    if (n) this.commit(n);
  }

  // ---------------- INVITADO ----------------
  static guest(name: string, code: string): Room {
    const r = new Room('guest', code, name);
    r.set({ me: 1 });
    r.startGuest();
    return r;
  }

  private startGuest() {
    this.set({ status: 'connecting' });
    const peer = new Peer(peerOptions());
    this.peer = peer;
    let tries = 0;
    peer.on('open', () => this.connectToHost());
    peer.on('error', (err: any) => {
      if (err.type === 'peer-unavailable') {
        tries++;
        if (!this.snap.state && tries >= 3) {
          this.set({ status: 'error', error: 'No encontramos esa sala. Revisá el código.' });
          return;
        }
        this.set({ status: 'reconnecting' });
        this.retryTimer = window.setTimeout(() => this.connectToHost(), 2500);
      } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) {
        this.set({ status: 'reconnecting' });
      }
    });
    peer.on('disconnected', () => { if (!this.dead) setTimeout(() => !this.dead && peer.reconnect(), 1500); });
  }

  private connectToHost() {
    if (this.dead || !this.peer || this.peer.destroyed) return;
    const c = this.peer.connect(PREFIX + this.code, { reliable: true, serialization: 'json' });
    c.on('open', () => {
      this.conn = c;
      c.send({ t: 'hello', name: this.name, clientId: clientId() });
      this.set({ status: 'open', error: null, partnerOnline: true });
      sessionStorage.setItem('cs-session', JSON.stringify({ role: 'guest', code: this.code, name: this.name }));
    });
    c.on('data', (raw) => {
      const m = raw as Msg;
      if (m.t === 'state') this.set({ state: m.state, offset: m.state.now ? Date.now() - m.state.now : 0 });
      if (m.t === 'full') { this.set({ status: 'error', error: 'Esa sala ya tiene dos jugadores.' }); this.leave(); }
    });
    c.on('close', () => {
      if (this.dead) return;
      this.conn = null;
      this.set({ status: 'reconnecting', partnerOnline: false });
      this.retryTimer = window.setTimeout(() => this.connectToHost(), 2000);
    });
  }

  // ---------------- COMÚN ----------------
  dispatch(a: Action) {
    if (this.role === 'host') this.dispatchAs(a, 0);
    else if (this.conn?.open) this.conn.send({ t: 'action', action: a });
  }

  leave() {
    this.dead = true;
    clearTimeout(this.retryTimer);
    clearTimeout(this.ruletaTimer);
    this.conn?.close();
    this.peer?.destroy();
    sessionStorage.removeItem('cs-session');
  }

  get link() {
    return `${location.origin}${location.pathname}?sala=${this.code}`;
  }
}
