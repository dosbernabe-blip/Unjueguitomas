# UNO & Chamuyo Online

Aplicación web multijugador en tiempo real (PWA mobile-first) para jugar partidas rápidas a distancia con amigos usando un mazo de UNO. Sin login ni base de datos, con backend autoritativo.

## Modos de juego incluidos

1. **Igual o más alto** (2–6 jug.) — Desconfío de a 1 carta boca abajo con cartas ocultas y regla del 9.
2. **El Regalo** (2–6 jug.) — Lectura psicológica al estilo *Cockroach Poker* declarando colores.
3. **Desconfío Ciego** (2–6 jug.) — Cantá color y número boca abajo siguiendo reglas de UNO.
4. **UNO Original** (2–8 jug.) — Mazo completo de 108 cartas con switches configurables en el lobby (acumulación de `+2`/`+4`, robar hasta poder jugar, botón obligatorio `¡UNO!`).

## Desarrollo local

```bash
npm install
npm test
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- Backend (Express + Socket.io): `http://localhost:3001`

## Build de producción y Docker

```bash
npm run build
npm start
```

Con Docker:

```bash
docker build -t uno-chamuyo .
docker run -p 3001:3001 --restart unless-stopped uno-chamuyo
```

## Despliegue rápido

- **Render (gratis, 1 click):** subí el repo a GitHub e importá el Blueprint con [render.yaml](render.yaml).
- **Fly.io (latencia mínima en Sudamérica):** `fly launch` usando el [Dockerfile](Dockerfile) incluido y `fly deploy`.
- **Self-hosted 24/7 sin límites (PC / Raspberry Pi / VPS + Cloudflare Tunnel):** levantá el contenedor Docker o `npm start` en el puerto `3001` y exponelo con `cloudflared tunnel --url http://localhost:3001` (o un túnel fijo con dominio propio en Cloudflare Zero Trust).
