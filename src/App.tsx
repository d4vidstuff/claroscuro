import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { screenOf } from './game/engine';
import { Room, RoomSnapshot, normalizeCode } from './net/room';
import { Effects } from './ui/effects';
import { Deco, InkCurtain, InkDefs } from './ui/ink';
import { Final, Game, Home, Join, Lobby, Pacto } from './ui/screens';
import { TipLayer } from './ui/tips';

const EMPTY: RoomSnapshot = { state: null, me: null, status: 'idle', error: null, partnerOnline: false };

function useRoomSnap(room: Room | null): RoomSnapshot {
  return useSyncExternalStore(
    (cb) => (room ? room.subscribe(cb) : () => {}),
    () => (room ? room.snap : EMPTY),
  );
}

/** Retoma la sesión de esta pestaña si se recargó la página (una sola vez por carga). */
let resumed: Room | null | undefined;
function resume(): Room | null {
  if (resumed !== undefined) return resumed;
  resumed = resumeOnce();
  return resumed;
}
function resumeOnce(): Room | null {
  try {
    const s = JSON.parse(sessionStorage.getItem('cs-session') || 'null');
    if (!s) return null;
    return s.role === 'host' ? Room.host(s.name, s.code) : Room.guest(s.name, s.code);
  } catch { return null; }
}

export default function App() {
  const urlCode = normalizeCode(new URLSearchParams(location.search).get('sala') || '');
  const [room, setRoom] = useState<Room | null>(() => resume());
  const [nav, setNav] = useState<'home' | 'join'>(urlCode ? 'join' : 'home');
  const snap = useRoomSnap(room);

  const target = room ? (snap.state ? screenOf(snap.state) : 'lobby') : nav;
  const [shown, setShown] = useState(target);
  const [curtain, setCurtain] = useState<'idle' | 'cover' | 'reveal'>('idle');
  const busy = useRef(false);

  // Transición de tinta: cubre, cambia de pantalla y destapa.
  useEffect(() => {
    if (target === shown || busy.current) return;
    busy.current = true;
    setCurtain('cover');
    const t1 = setTimeout(() => { setShown(target); setCurtain('reveal'); }, 520);
    const t2 = setTimeout(() => { setCurtain('idle'); busy.current = false; }, 1100);
    return () => { clearTimeout(t1); clearTimeout(t2); busy.current = false; };
  }, [target, shown]);

  useEffect(() => {
    if (urlCode && room) history.replaceState(null, '', location.pathname);
  }, [room]);

  const leave = () => {
    if (room?.role === 'host') {
      localStorage.removeItem('cs-host-' + room.code);
      localStorage.removeItem('cs-host-guest-' + room.code);
    }
    room?.leave();
    setRoom(null);
    setNav('home');
    history.replaceState(null, '', location.pathname);
  };

  const { state, me } = snap;
  let content: React.ReactNode = null;
  if (shown === 'home') content = <Home onCreate={(n) => setRoom(Room.host(n))} onJoin={() => setNav('join')} />;
  else if (shown === 'join') content = <Join initialCode={urlCode} onBack={() => setNav('home')} onJoin={(n, c) => setRoom(Room.guest(n, c))} />;
  else if (shown === 'lobby' && room) content = <Lobby room={room} snap={snap} onLeave={leave} />;
  else if (shown === 'pacto' && room && state && me !== null && state.players[1]) content = <Pacto state={state} me={me} room={room} />;
  else if (shown === 'game' && room && state && me !== null && state.players[1]) content = <Game state={state} me={me} room={room} snap={snap} onLeave={leave} />;
  else if (shown === 'final' && room && state && me !== null && state.winner !== null) content = <Final state={state} me={me} room={room} onLeave={leave} />;

  return (
    <div className="app">
      <InkDefs />
      {(shown === 'home' || shown === 'join' || shown === 'lobby') && <Deco />}
      <AnimatePresence mode="popLayout">
        <motion.div key={shown} className="screen" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.01 } }}>
          {content}
        </motion.div>
      </AnimatePresence>
      <Effects state={state} me={me} />
      <InkCurtain state={curtain} />
      <TipLayer />
    </div>
  );
}
