# Claroscuro

Un juego de luces y sombras para dos. Solo adultos (+18).

Dos formas de jugar:

- **En línea:** cada uno desde su dispositivo. Uno crea la sala y comparte el código de 4 letras o el link; el otro entra y juegan en vivo.
- **En este dispositivo:** los dos en el mismo celu o compu, pasándoselo en cada turno. No necesita internet una vez cargada la página.

## Cómo se juega

- Tres mazos de 36 cartas: **○ Claro** (suave, 1 punto), **◐ Penumbra** (picante, 2) y **● Oscuro** (+18, 3). Más 9 comodines y 15 Deseos.
- En tu turno elegís un mazo y cumplís la carta. Si no querés, usás un **Pase** (3 por jugador) o la rechazás y tu pareja suma los puntos.
- El mazo Oscuro se abre cuando alguien llega a **8 puntos**.
- **Ronda comodín:** al empezar y cada 3 rondas, una ruleta gira sola para cada jugador y le da un **Comodín**.
- Gana quien llegue primero a **21** y elige un **Deseo**.
- Palabra de seguridad: **«Luz»**. Cualquiera la toca y la carta se cancela, sin perder puntos.
- **Con o sin alcohol** (se elige al crear la sala): con alcohol, cada 2 rondas gira la ruleta del shot.
- **Expansión «Sos mía/o…»** (opcional, solo parejas): 18 cartas rosas de pose con temporizador, mezcladas en el mazo Oscuro (3 puntos).
- **Barajar:** los mazos se arrastran de un lado a otro; deslizando uno hacia arriba se saca carta.
- **Ver el mazo:** desde el inicio o la partida, las cartas en 3 columnas, con las que ya salieron y las de expansiones bloqueadas.

Al pasar el cursor por encima de cualquier elemento aparece una explicación corta (en el celular, manteniendo apretado).

## Tecnología

- Vite + React + TypeScript
- [PeerJS](https://peerjs.com) (WebRTC): conexión directa entre los dos navegadores, sin base de datos. El anfitrión guarda el estado oficial de la partida y lo reparte; si alguien recarga la página, se reconecta solo.
- framer-motion para las transiciones de tinta y las animaciones.
- Sonidos: muestras CC0 de Kenney y OpenGameArt, procesadas para el juego (`public/sfx/`, créditos en `public/sfx/CREDITOS.md`, script en `tools/sfx/`). Se pueden silenciar con el botón del parlante.

## Desarrollo

```bash
npm install
npm run dev
```

Para probar sin internet, levantá un servidor de señalización local y apuntá la app a él con un `.env.local`:

```bash
npx peerjs --port 9000 --host 127.0.0.1 --path /
```

```
VITE_PEER_HOST=127.0.0.1
VITE_PEER_PORT=9000
VITE_PEER_SECURE=false
```

Ver `.env.example` para usar un servidor PeerJS o TURN propio.

## Deploy

Es un sitio estático: `npm run build` genera `dist/`. Funciona tal cual en Vercel, Netlify o GitHub Pages.
