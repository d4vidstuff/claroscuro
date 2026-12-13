import { COMODIN, DESEO } from '../game/cards';
import { Level, cardAt } from '../game/engine';

/**
 * Elige el ícono de cada carta según lo que pide. Las reglas van de lo más específico
 * a lo más general; si nada coincide, se usa el ícono por defecto del tipo y nivel.
 */
const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const POSE_RULES: [RegExp, string][] = [
  [/ducha/, 'shower'], [/espejo|reflejo/, 'mirror'], [/silla\b/, 'chair'], [/escalon|escalera/, 'stairs'], [/sillon|apoyabrazos/, 'sofa'],
  [/susurr|oido/, 'ear'], [/decidis|vos arriba|amazona/, 'crown'], [/no te podes mover|sin moverse/, 'lock'], [/\b69\b/, 'flame'],
  [/favorita/, 'heart'], [/marca el ritmo/, 'flame'],
  [/mesa/, 'table'], [/pared/, 'wall'], [/silencio|ruido/, 'silence'], [/ojos cerrados|a ciegas/, 'blindfold'],
  [/cancion|ritmo/, 'music'], [/mandas|manda|obedec|elijas|no puede cambiar/, 'crown'], [/lento|apuro|acelerar|despacio|contando/, 'hourglass'],
  [/luz prendida/, 'bulb'], [/susurr|oido/, 'ear'], [/sin besarse|labios/, 'lips'], [/sin usar las manos|sin apoyar las manos/, 'hand'],
  [/cuatro poses|cambien/, 'repeat'], [/abraz|cucharita/, 'hug'], [/cama|almohada/, 'bed'], [/mirand|ojos/, 'eye'],
];

/** Ajustes a mano para cartas donde la palabra clave engaña. */
const OVERRIDES: [RegExp, string][] = [
  [/beso de 10 segundos sin usar las manos|besale la mano, la muneca|beso en la palma|recorrerle con los labios|besale el pecho por encima|elige una zona de su cuerpo|elige donde besarte|solo podes usar la boca|recorrele con besos|mantenganla 30 segundos mientras se besan/, 'lips'],
  [/escribi con el dedo/, 'hand'],
  [/acariciale la espalda por debajo/, 'feather'],
  [/abrazale por detras y besale/, 'hug'],
  [/excita|provoque despacio|gima|provocale durante 1 minuto sin tocar|movete despacio|mas atrevido que querrias/, 'flame'],
  [/sonido mio/, 'ear'],
  [/describirme con tres palabras|palabra o frase/, 'talk'],
  [/juguete/, 'dice'],
  [/fantasia mas oscura/, 'cloud'],
  [/termina esta noche y llevale/, 'house'],
  [/sin ropa de la cintura para abajo/, 'undies'],
  [/te vende los ojos/, 'blindfold'],
  [/provocale con la mano/, 'hand'],
  [/te ponga en la posicion|mandar o que te manden/, 'crown'],
  [/posicion queres probar/, 'sparkle'],
];

const RULES: [RegExp, string][] = [
  [/venda|ojos cerrados|cerra los ojos|ojos vendados/, 'blindfold'],
  [/hielo|cubito/, 'ice'],
  [/dulce|miel|chocolate/, 'cherry'],
  [/aceite/, 'drop'],
  [/ducha|banen|bano/, 'shower'],
  [/espejo/, 'mirror'],
  [/ascensor/, 'lock'],
  [/contra la pared/, 'wall'],
  [/celular|mensaje/, 'phone'],
  [/foto/, 'camera'],
  [/perfume|aroma/, 'perfume'],
  [/striptease|baile erotico|bailale|bailando|sensual/, 'heel'],
  [/cancion|bailen|musica|ritmo|estribillo/, 'music'],
  [/ropa interior/, 'undies'],
  [/ata(le|r)\b|atale|ataduras|manos detras/, 'rope'],
  [/orden|obedec|ruegue|te dice donde|tu pareja elige|decide si/, 'crown'],
  [/lengua|lame|lamele/, 'tongue'],
  [/mord|dientes/, 'bite'],
  [/prenda|remera|ropa|desvest|desnud|sacale|quitale|quitate|desabroch|outfit|sacarme/, 'shirt'],
  [/sopla|respir/, 'wind'],
  [/punta de los dedos|cosquillas|recorr|acarici/, 'feather'],
  [/masaje/, 'hand'],
  [/abraz|cucharita|regazo|sentate encima|sentale|horcajadas/, 'hug'],
  [/susurr|al oido|oreja|lobulo/, 'ear'],
  [/cama\b|en la cama/, 'bed'],
  [/fantasia|imagin|sueno/, 'cloud'],
  [/mano|dedos|toque|toca|tocar|tocando/, 'hand'],
  [/mirale|mirense|mirada|mirar|ojos|ver cuando/, 'eye'],
  [/beso|besa|besale|besarte|besarme|besen|labio|boca/, 'lips'],
  [/\b(reir|reirse|riase|risa|chiste)\b|imita|exagerad|divertid/, 'laugh'],
  [/pose|sexy|seductor|provocativ/, 'sparkle'],
  [/verguenza|nunca me contaste|no te animaste|nunca le dijiste|todavia no me contaste|secreto/, 'lock'],
  [/recuerdo|momento|la vez|memorable|primera vez|primero|\bcita\b|\bmanana\b/, 'memory'],
  [/casa|lugar|publico|fuera de/, 'house'],
  [/noche|dormir|nunca/, 'moon'],
  [/ganas|calient|excit|encend|caliente/, 'flame'],
  [/minuto|segundos/, 'clock'],
];

const cache = new Map<string, string>();

export function iconFor(level: Level, idx: number): string {
  const key = level + idx;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = cardAt(level, idx);
  const t = norm(c.t + ' ' + (c.pose ?? ''));
  let icon = '';
  if (c.sos) icon = POSE_RULES.find(([r]) => r.test(t))?.[1] ?? 'hearts';
  else {
    icon = OVERRIDES.find(([r]) => r.test(t))?.[1] ?? RULES.find(([r]) => r.test(t))?.[1] ?? '';
    if (!icon) {
      if (c.k === 'V') icon = /^(conta|describ|deci)/.test(t) ? 'talk' : 'ask';
      else icon = level === 'claro' ? 'heart' : 'flame';
    }
  }
  cache.set(key, icon);
  return icon;
}

export const COMODIN_ICONS = ['domino', 'shield', 'swap', 'double', 'mirror', 'shirt', 'crown', 'bulbOff', 'coin'];
export const DESEO_ICONS = ['crown', 'hand', 'cup', 'heel', 'cloud', 'candle', 'yes', 'pin', 'sparkle', 'lotus', 'dinner', 'moon', 'masks', 'noPhone', 'repeat'];
// Comprobación en desarrollo: tiene que haber un ícono por cada comodín y deseo.
if (import.meta.env.DEV && (COMODIN_ICONS.length !== COMODIN.length || DESEO_ICONS.length !== DESEO.length)) console.warn('Faltan íconos de comodines o deseos');
