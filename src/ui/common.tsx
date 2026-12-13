import { AnimatePresence, motion } from 'framer-motion';
import { ReactNode } from 'react';
import { RULETA_EVERY, UNLOCK, WIN } from '../game/engine';

export function Modal({ open, onClose, children, dark }: { open: boolean; onClose?: () => void; children: ReactNode; dark?: boolean }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-bg" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className={`panel modal ${dark ? 'dark' : ''}`} onClick={(e) => e.stopPropagation()}
            initial={{ scale: 0.6, rotate: -6, y: 40 }} animate={{ scale: 1, rotate: 0, y: 0 }} exit={{ scale: 0.7, rotate: 4, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 22 }}>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function RulesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose}>
      <h2 className="display">Cómo se juega</h2>
      <div className="rules-list">
        <p>Empiezan en la luz y terminan en la oscuridad. Gana quien llegue primero a <b>{WIN} puntos</b> y se lleva un <b>Deseo</b>.</p>
        <p><b>En tu turno</b> elegís un mazo: <b>○ Claro</b> (suave, 1 punto), <b>◐ Penumbra</b> (picante, 2) u <b>● Oscuro</b> (+18, 3). Cumplís la carta y sumás.</p>
        <p><b>¿Quién la cumple?</b> Quien la saca, y va dirigida a su pareja. Si la cumple, suma. Las excepciones son los comodines Delegar (la cumple la pareja, pero suma quien la sacó) y Espejo (la cumplen y suman los dos).</p>
        <p><b>Si no querés cumplirla:</b> usás un <b>Pase</b> (tenés 3, sin penalidad) o la rechazás y tu pareja se lleva los puntos.</p>
        <p><b>Verdades:</b> si tu pareja no te cree, puede pedir que saques otra carta del mismo nivel.</p>
        <p><b>La oscuridad se gana:</b> el mazo Oscuro se abre cuando alguien llega a {UNLOCK} puntos.</p>
        <p><b>Ronda comodín:</b> al empezar y cada {RULETA_EVERY / 2} rondas, la ruleta gira sola para cada uno y lo que sale va a la mano.</p>
        <p><b>Comodines:</b> se juegan en tu turno, antes de sacar carta. El Escudo se usa cuando ya tenés la carta delante.</p>
        <p><b>Palabra de seguridad: «Luz».</b> Cualquiera de los dos la toca y la carta se cancela, sin perder puntos y sin preguntas.</p>
        <p><b>Con alcohol:</b> si lo eligieron al crear la sala, cada 2 rondas gira la ruleta del shot y decide quién toma (o los dos, o nadie).</p>
        <p><b>Expansión «Sos mía/o…»:</b> cartas rosas de pose con tiempo, mezcladas en el mazo Oscuro. Se activa al crear la sala. Solo para parejas.</p>
        <p><b>Barajar:</b> arrastrá los mazos de un lado a otro para cambiarlos de lugar, o deslizá uno hacia arriba para sacar carta.</p>
        <p className="muted">Regla de oro: nadie hace nada que no quiera.</p>
      </div>
      <button className="btn wide primary" style={{ marginTop: 18 }} onClick={onClose}>Entendido</button>
    </Modal>
  );
}

export function Btn(props: React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'primary' | 'ghost'; wide?: boolean; small?: boolean }) {
  const { kind, wide, small, className = '', ...rest } = props;
  return <button {...rest} className={`btn ${kind === 'primary' ? 'primary' : ''} ${wide ? 'wide' : ''} ${small ? 'small' : ''} ${className}`} />;
}

export const pop = {
  initial: { opacity: 0, y: 24, rotate: -2 },
  animate: { opacity: 1, y: 0, rotate: 0 },
};
export const stagger = (i: number) => ({ ...pop, transition: { delay: 0.08 * i + 0.25, type: 'spring' as const, stiffness: 300, damping: 22 } });
