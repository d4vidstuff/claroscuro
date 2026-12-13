import { useEffect, useRef } from 'react';
import { C, LEVELS, P, State } from '../game/engine';
import { SEG_DEG, SPIN, SPIN_EASE, startOf, target } from '../ui/ruleta';
import { SHOT_INTRO, SHOT_SEG, SHOT_SPIN, shotTarget } from '../ui/extras';
import { preloadSounds, sfx, unlockAudio } from './sfx';

/** Curva cubic-bezier (la misma del giro de la ruleta): progreso en el tiempo x → valor y. */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = (u: number) => ((ax * u + bx) * u + cx) * u;
  const Y = (u: number) => ((ay * u + by) * u + cy) * u;
  return (x: number) => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (X(m) < x) lo = m; else hi = m; }
    return Y((lo + hi) / 2);
  };
}
const ease = bezier(...SPIN_EASE);

/** Momentos (ms desde el inicio del giro) en que un borde de gajo pasa bajo la gota. */
function tickTimes(a0: number, a1: number, segDeg = SEG_DEG, spin = SPIN): number[] {
  const out: number[] = [];
  let last = Math.floor(a0 / segDeg);
  for (let ms = 0; ms <= spin; ms += 8) {
    const a = a0 + (a1 - a0) * ease(ms / spin);
    const seg = Math.floor(a / segDeg);
    if (seg !== last) { out.push(ms); last = seg; }
  }
  return out;
}

/** Escucha los cambios de la partida y hace sonar lo que corresponde, igual en los dos dispositivos. */
export function useGameSounds(state: State | null, me: P | null) {
  const prev = useRef<State | null>(state);
  const heardEvent = useRef<number | null>(state?.event?.id ?? null);
  const heardRuleta = useRef<number | null>(state?.ruleta?.n ?? null);
  const heardShot = useRef<number | null>(state?.shot?.n ?? null);

  useEffect(() => {
    const p = prev.current;
    prev.current = state;
    if (!state) { sfx.stopAmbience(); return; }
    if (!p) { heardEvent.current = state.event?.id ?? null; heardRuleta.current = state.ruleta?.n ?? null; return; }

    // Entró la pareja
    if (!p.players[1] && state.players[1]) sfx.doorbell();
    // Alguien aceptó el pacto
    const acc = (s: State) => s.players.filter((x) => x?.accepted).length;
    if (acc(state) > acc(p)) sfx.stamp();

    // Carta nueva sobre la mesa
    const c = state.card;
    if (state.phase === 'card' && c && (p.phase !== 'card' || p.card?.idx !== c.idx || p.card?.level !== c.level)) {
      sfx.draw(c.level);
      setTimeout(() => sfx.flip(), 330);
      if (c.mods.blackout && p.phase !== 'card') setTimeout(() => sfx.switchOff(), 150);
    }

    // Mientras haya una carta Oscura en juego: latido y drone de fondo
    if (state.phase === 'card' && c && c.level !== 'claro') sfx.startAmbience(c.level);
    else sfx.stopAmbience();

    // Ronda comodín: giro con tics sincronizados
    const r = state.ruleta;
    if (state.phase === 'ruleta' && r && r.n !== heardRuleta.current) {
      heardRuleta.current = r.n;
      const elapsed = Date.now() - r.at;
      for (const k of [0, 1] as const) {
        const start = startOf(k) - elapsed;
        if (start < -200) continue;
        const a0 = k === 0 ? 0 : target(0, r.results[0]);
        sfx.ruletaSpin(tickTimes(a0, target(k, r.results[k])), Math.max(0, start));
        sfx.ruletaResult(Math.max(0, start) + SPIN);
      }
    }

    // Ruleta del shot
    const sh = state.shot;
    if (state.phase === 'shot' && sh && sh.n !== heardShot.current) {
      heardShot.current = sh.n;
      const start = SHOT_INTRO - (Date.now() - sh.at);
      if (start > -200) {
        sfx.ruletaSpin(tickTimes(0, shotTarget(sh.result), SHOT_SEG, SHOT_SPIN), Math.max(0, start));
        sfx.ruletaResult(Math.max(0, start) + SHOT_SPIN);
        setTimeout(() => sfx.whip(), Math.max(0, start) + SHOT_SPIN + 250);
      }
    }

    // Victoria
    if (state.phase === 'deseo' && p.phase !== 'deseo') setTimeout(() => sfx.win(), 500);

    // Eventos
    const e = state.event;
    if (!e || e.id === heardEvent.current) return;
    heardEvent.current = e.id;
    const lv = e.level;
    if (e.how === 'done' && lv) sfx.done(lv, LEVELS[lv].pts);
    else if (e.how === 'reject') sfx.reject();
    else if (e.how === 'pase') sfx.pase();
    else if (e.how === 'escudo') sfx.magic();
    else if (e.kind === 'luz') sfx.luz();
    else if (e.kind === 'otra') sfx.otra();
    else if (e.kind === 'coin') sfx.coin(e.scores?.[0]?.p === me);
    else if (e.kind === 'orders') sfx.whip();
    else if (e.kind === 'deseo') setTimeout(() => sfx.deseo(), 600);
    else if (e.kind === 'timer') sfx.stamp();
    else if (e.cid === C.ROBO) sfx.sneak();
    else if (e.cid === C.APAGON) { sfx.magic(); setTimeout(() => sfx.switchOff(), 350); }
    else if (e.cid !== undefined) sfx.magic();
    if (e.kind === 'unlock') setTimeout(() => sfx.unlock(), e.how === 'done' ? 1600 : 300);
    if (e.cid === C.PRENDA) setTimeout(() => sfx.score(1), 300);
  }, [state]);
}

/** Desbloquea el audio con el primer toque y hace "clic" en cada botón. */
export function useClickSounds() {
  useEffect(() => {
    // Descarga los sonidos apenas abre la página, así están listos para el primer toque.
    const idle = (window as any).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 300));
    idle(() => preloadSounds());
    const down = (e: PointerEvent) => {
      unlockAudio();
      const el = (e.target as Element)?.closest?.('button, [role=checkbox]');
      if (el && !(el as HTMLButtonElement).disabled && el.getAttribute('aria-disabled') !== 'true') sfx.click();
    };
    document.addEventListener('pointerdown', down, true);
    return () => document.removeEventListener('pointerdown', down, true);
  }, []);
}
