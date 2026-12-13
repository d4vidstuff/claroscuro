import { useEffect, useState } from 'react';
import { isMuted, onMuteChange, setMuted, sfx, unlockAudio } from '../sound/sfx';

export function SoundToggle({ floating }: { floating?: boolean }) {
  const [m, setM] = useState(isMuted());
  useEffect(() => onMuteChange(() => setM(isMuted())), []);
  return (
    <button className={`icon-btn ${floating ? 'sound-float' : ''}`} aria-label={m ? 'Activar sonido' : 'Silenciar'}
      data-tip={m ? 'Sonido apagado. Tocá para activarlo.' : 'Sonido activado. Tocá para silenciar.'}
      onClick={() => { unlockAudio(); setMuted(!m); if (m) setTimeout(() => sfx.click(), 50); }}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
        {m ? <path d="M17 9l5 6M22 9l-5 6" /> : <><path d="M16.5 8.5a5 5 0 0 1 0 7" /><path d="M19 6a8.5 8.5 0 0 1 0 12" /></>}
      </svg>
    </button>
  );
}
