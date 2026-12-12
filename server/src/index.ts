import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@uno-chamuyo/shared';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import { RoomManager } from './rooms/roomManager.js';
import { broadcastRoomState, registerSocketHandlers } from './socket/handlers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3001;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // cada 5 minutos

const app = express();
app.use(cors());

const httpServer = http.createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: true,
    methods: ['GET', 'POST'],
  },
});

const roomManager = new RoomManager({
  onRoomUpdated: (room) => broadcastRoomState(io, roomManager, room),
  onRoomClosed: (roomCode, reason) => {
    io.to(roomCode).emit('room:closed', { reason });
  },
});

registerSocketHandlers(io, roomManager);

app.get('/health', (_req, res) => {
  res.json({ ok: true, rooms: roomManager.getRoomCount() });
});

// En producción sirve el build estático de Vite (client/dist) desde el mismo origen.
const clientDistDir = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

const cleanupTimer = setInterval(() => {
  roomManager.cleanupInactiveRooms();
}, CLEANUP_INTERVAL_MS);
cleanupTimer.unref();

httpServer.listen(PORT, () => {
  console.log(`UNO & Chamuyo server escuchando en http://localhost:${PORT}`);
});
