import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { screenOf } from './game/engine';
import { LocalRoom } from './net/local';
import { Room, RoomSnapshot, normalizeCode } from './net/room';
import { Effects } from './ui/effects';
import { useClickSounds, useGameSounds } from './sound/director';
import { sfx } from './sound/sfx';
import { SoundToggle } from './ui/sound-toggle';
import { Deco, InkCurtain, InkDefs } from './ui/ink';
import { CreateSetup, Final, Game, Home, Join, LocalSetup, Lobby, Pacto } from './ui/screens';
import { TipLayer } from './ui/tips';

const EMPTY: RoomSnapshot = { state: null, me: null, status: 'idle', error: null, partnerOnline: false };

type AnyRoom = Room | LocalRoom;

function useRoomSnap(room: AnyRoom | null): RoomSnapshot {
  return useSyncExternalStore(
    (cb) => (room ? room.subscribe(cb) : () => {}),
    () => (room ? room.snap : EMPTY),
  );
}

/** Retoma la sesión de esta pestaña si se recargó la página (una sola vez por carga). */
let resumed: AnyRoom | null | undefined;
function resume(): AnyRoom | null {
  if (resumed !== undefined) return resumed;
  resumed = resumeOnce();
  return resumed;
}
function resumeOnce(): AnyRoom | null {
  try {
    const s = JSON.parse(sessionStorage.getItem('cs-session') || 'null');
    if (!s) return null;
    if (s.role === 'local') return LocalRoom.resume();
    return s.role === 'host' ? Room.host(s.name, s.code) : Room.guest(s.name, s.code);
  } catch { return null; }
}

export default function App() {
  const urlCode = normalizeCode(new URLSearchParams(location.search).get('sala') || '');
  const [room, setRoom] = useState<AnyRoom | null>(() => resume());
  const [nav, setNav] = useState<'home' | 'join' | 'local' | 'setup'>(urlCode ? 'join' : 'home');
  const [hostName, setHostName] = useState('');
  const hasLocal = !!localStorage.getItem('cs-local');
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
    sfx.ink();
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
  useGameSounds(state, me);
  useClickSounds();
  let content: React.ReactNode = null;
  if (shown === 'home') content = <Home onCreate={(n) => { setHostName(n); setNav('setup'); }} onJoin={() => setNav('join')} onLocal={() => setNav('local')}
    onResumeLocal={hasLocal && !room ? () => setRoom(LocalRoom.resume()) : undefined} />;
  else if (shown === 'local') content = <LocalSetup onBack={() => setNav('home')} onStart={(a, b, o) => setRoom(LocalRoom.start(a, b, o))} />;
  else if (shown === 'setup') content = <CreateSetup name={hostName} onBack={() => setNav('home')} onCreate={(o) => setRoom(Room.host(hostName, undefined, o))} />;
  else if (shown === 'join') content = <Join initialCode={urlCode} onBack={() => setNav('home')} onJoin={(n, c) => setRoom(Room.guest(n, c))} />;
  else if (shown === 'lobby' && room instanceof Room) content = <Lobby room={room} snap={snap} onLeave={leave} />;
  else if (shown === 'pacto' && room && state && me !== null && state.players[1]) content = <Pacto state={state} me={me} room={room} />;
  else if (shown === 'game' && room && state && me !== null && state.players[1]) content = <Game state={state} me={me} room={room} snap={snap} onLeave={leave} />;
  else if (shown === 'final' && room && state && me !== null && state.winner !== null) content = <Final state={state} me={me} room={room} onLeave={leave} />;

  return (
    <div className="app">
      <InkDefs />
      {(shown === 'home' || shown === 'join' || shown === 'local' || shown === 'setup' || shown === 'lobby') && <Deco />}
      <AnimatePresence mode="popLayout">
        <motion.div key={shown} className="screen" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.01 } }}>
          {content}
        </motion.div>
      </AnimatePresence>
      <Effects state={state} me={me} />
      <InkCurtain state={curtain} />
      <TipLayer />
      {shown !== 'game' && <SoundToggle floating />}
    </div>
  );
}
