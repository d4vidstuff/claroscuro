import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';

/**
 * Globo de explicación global. Cualquier elemento con `data-tip="..."` lo muestra:
 * con el mouse al pasar por encima, y en pantallas táctiles al mantener apretado.
 */
interface Tip { text: string; x: number; y: number; tail: number; below: boolean; key: number }

export function TipLayer() {
  const [tip, setTip] = useState<Tip | null>(null);
  const current = useRef<Element | null>(null);
  const timer = useRef<number>();
  const key = useRef(0);
  const swallow = useRef(false); // tras un toque largo, el soltar no debe activar el botón

  useEffect(() => {
    const show = (el: Element) => {
      const text = el.getAttribute('data-tip');
      if (!text) return;
      const r = el.getBoundingClientRect();
      const below = r.top < 120;
      const cx = r.left + r.width / 2;
      const half = Math.min(130, window.innerWidth / 2 - 10);
      const x = Math.min(window.innerWidth - half - 10, Math.max(half + 10, cx));
      current.current = el;
      setTip({ text, x, tail: cx - x, y: below ? r.bottom + 12 : r.top - 12, below, key: ++key.current });
    };
    const hide = () => { current.current = null; setTip(null); };

    const over = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const el = (e.target as Element)?.closest?.('[data-tip]');
      if (el === current.current) return;
      clearTimeout(timer.current);
      if (!el) { hide(); return; }
      timer.current = window.setTimeout(() => show(el), 280);
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') { clearTimeout(timer.current); hide(); return; }
      const el = (e.target as Element)?.closest?.('[data-tip]');
      clearTimeout(timer.current);
      swallow.current = false;
      if (el) timer.current = window.setTimeout(() => { show(el); swallow.current = true; navigator.vibrate?.(10); }, 450);
    };
    const click = (e: MouseEvent) => {
      if (!swallow.current) return;
      swallow.current = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const menu = (e: Event) => { if ((e.target as Element)?.closest?.('[data-tip]')) e.preventDefault(); };
    const up = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      clearTimeout(timer.current);
      if (current.current) timer.current = window.setTimeout(hide, 1800);
    };
    const away = () => { clearTimeout(timer.current); hide(); };

    document.addEventListener('pointerover', over);
    document.addEventListener('pointerdown', down);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
    document.addEventListener('click', click, true);
    document.addEventListener('contextmenu', menu);
    window.addEventListener('scroll', away, true);
    window.addEventListener('blur', away);
    return () => {
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
      document.removeEventListener('click', click, true);
      document.removeEventListener('contextmenu', menu);
      window.removeEventListener('scroll', away, true);
      window.removeEventListener('blur', away);
    };
  }, []);

  // Si el elemento desaparece (cambio de pantalla), cerramos el globo.
  useEffect(() => {
    if (!tip) return;
    const id = setInterval(() => { if (current.current && !current.current.isConnected) { current.current = null; setTip(null); } }, 300);
    return () => clearInterval(id);
  }, [tip]);

  return (
    <div className="tip-layer">
      <AnimatePresence>
        {tip && (
          <motion.div key={tip.key} className={`tip ${tip.below ? 'below' : ''}`}
            style={{ left: tip.x, top: tip.y, ['--tail' as string]: `${tip.tail}px` }}
            initial={{ opacity: 0, scale: 0.5, rotate: -6, y: tip.below ? -8 : 8 }}
            animate={{ opacity: 1, scale: 1, rotate: -1, y: 0 }}
            exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.12 } }}
            transition={{ type: 'spring', stiffness: 520, damping: 22 }}>
            {tip.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
