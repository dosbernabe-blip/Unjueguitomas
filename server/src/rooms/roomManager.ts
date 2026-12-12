import crypto from 'node:crypto';
import {
  DEFAULT_UNO_CONFIG,
  GAME_MODES,
  type ChatMessage,
  type ClientRoomState,
  type GameAction,
  type GameMode,
  type PublicPlayer,
  type SessionCredentials,
  type UnoOriginalConfig,
} from '@uno-chamuyo/shared';
import { getGameEngine } from '../games/registry.js';
import { RoomStore, type ServerPlayer, type ServerRoom } from './roomStore.js';

export const ROOM_INACTIVITY_TTL_MS = 30 * 60 * 1000; // 30 minutos
export const REVEAL_AUTO_ADVANCE_MS = 4000;
export const MAX_CHAT_MESSAGES = 50;
export const MAX_CHAT_LENGTH = 200;

export type RoomActionResult<T = void> =
  | { ok: true; data: T; room: ServerRoom }
  | { ok: false; error: string };

export interface RoomManagerOptions {
  now?: () => number;
  rng?: () => number;
  revealAutoAdvanceMs?: number;
  onRoomUpdated?: (room: ServerRoom) => void;
  onRoomClosed?: (roomCode: string, reason: string) => void;
}

function sanitizeNickname(raw: string): string | null {
  const clean = raw.trim().replace(/\s+/g, ' ');
  if (clean.length < 1 || clean.length > 20) return null;
  return clean;
}

function getModeMeta(mode: GameMode) {
  return GAME_MODES.find((m) => m.id === mode);
}

export class RoomManager {
  private readonly store = new RoomStore();
  private readonly now: () => number;
  private readonly rng: () => number;
  private readonly revealAutoAdvanceMs: number;
  private readonly onRoomUpdated?: (room: ServerRoom) => void;
  private readonly onRoomClosed?: (roomCode: string, reason: string) => void;

  constructor(options: RoomManagerOptions = {}) {
    this.now = options.now ?? (() => Date.now());
    this.rng = options.rng ?? Math.random;
    this.revealAutoAdvanceMs = options.revealAutoAdvanceMs ?? REVEAL_AUTO_ADVANCE_MS;
    this.onRoomUpdated = options.onRoomUpdated;
    this.onRoomClosed = options.onRoomClosed;
  }

  getRoom(code: string): ServerRoom | undefined {
    return this.store.get(code);
  }

  getRoomCount(): number {
    return this.store.size();
  }

  getSocketContext(socketId: string): { room: ServerRoom; player: ServerPlayer } | null {
    return this.store.findBySocket(socketId);
  }

  createRoom(
    socketId: string,
    nicknameRaw: string,
    requestedMode: GameMode = 'igual_o_mas_alto',
  ): RoomActionResult<SessionCredentials> {
    const nickname = sanitizeNickname(nicknameRaw);
    if (!nickname) {
      return { ok: false, error: 'Ingresá un apodo de entre 1 y 20 caracteres.' };
    }

    const meta = getModeMeta(requestedMode);
    if (!meta || !meta.available) {
      return { ok: false, error: 'Ese modo todavía no está disponible.' };
    }

    this.leaveRoom(socketId);

    const code = this.store.generateUniqueCode(this.rng);
    const playerId = crypto.randomUUID().slice(0, 8);
    const sessionToken = crypto.randomUUID();

    const host: ServerPlayer = {
      id: playerId,
      name: nickname,
      sessionToken,
      socketId,
      connected: true,
      disconnectedAt: null,
    };

    const room: ServerRoom = {
      code,
      mode: requestedMode,
      config: { unoOriginal: { ...DEFAULT_UNO_CONFIG } },
      status: 'lobby',
      hostId: playerId,
      players: [host],
      gameState: null,
      chatMessages: [],
      lastActivityAt: this.now(),
    };

    this.store.set(room);
    this.store.bindSocket(socketId, code, playerId);

    return {
      ok: true,
      room,
      data: { roomCode: code, playerId, sessionToken },
    };
  }

  joinRoom(
    socketId: string,
    roomCodeRaw: string,
    nicknameRaw: string,
  ): RoomActionResult<SessionCredentials> {
    const nickname = sanitizeNickname(nicknameRaw);
    if (!nickname) {
      return { ok: false, error: 'Ingresá un apodo de entre 1 y 20 caracteres.' };
    }

    const room = this.store.get(roomCodeRaw);
    if (!room) {
      return { ok: false, error: 'No existe ninguna sala con ese código.' };
    }

    if (room.status !== 'lobby') {
      return { ok: false, error: 'La partida ya comenzó. Esperá a que termine.' };
    }

    const engine = getGameEngine(room.mode);
    if (room.players.length >= engine.maxPlayers) {
      return { ok: false, error: 'La sala está llena.' };
    }

    const duplicate = room.players.some(
      (p) => p.name.toLowerCase() === nickname.toLowerCase(),
    );
    if (duplicate) {
      return { ok: false, error: 'Ya hay alguien con ese apodo en la sala.' };
    }

    this.leaveRoom(socketId);

    const playerId = crypto.randomUUID().slice(0, 8);
    const sessionToken = crypto.randomUUID();

    const player: ServerPlayer = {
      id: playerId,
      name: nickname,
      sessionToken,
      socketId,
      connected: true,
      disconnectedAt: null,
    };

    room.players.push(player);
    room.lastActivityAt = this.now();
    this.store.bindSocket(socketId, room.code, playerId);

    return {
      ok: true,
      room,
      data: { roomCode: room.code, playerId, sessionToken },
    };
  }

  reconnectPlayer(
    socketId: string,
    roomCodeRaw: string,
    sessionToken: string,
  ): RoomActionResult<{
    roomCode: string;
    playerId: string;
    previousSocketId: string | null;
  }> {
    const room = this.store.get(roomCodeRaw);
    if (!room) {
      return { ok: false, error: 'La sala ya no existe o expiró.' };
    }

    const player = room.players.find((p) => p.sessionToken === sessionToken);
    if (!player) {
      return { ok: false, error: 'Tu sesión no es válida para esta sala.' };
    }

    const previousSocketId =
      player.socketId && player.socketId !== socketId ? player.socketId : null;
    if (previousSocketId) {
      this.store.unbindSocket(previousSocketId);
    }

    player.socketId = socketId;
    player.connected = true;
    player.disconnectedAt = null;
    room.lastActivityAt = this.now();
    this.store.bindSocket(socketId, room.code, player.id);

    return {
      ok: true,
      room,
      data: { roomCode: room.code, playerId: player.id, previousSocketId },
    };
  }

  handleDisconnect(socketId: string): ServerRoom | null {
    const found = this.store.findBySocket(socketId);
    if (!found) return null;

    const { room, player } = found;
    this.store.unbindSocket(socketId);
    player.socketId = null;
    player.connected = false;
    player.disconnectedAt = this.now();
    room.lastActivityAt = this.now();
    return room;
  }

  leaveRoom(socketId: string): { room: ServerRoom | null; deletedCode?: string } {
    const found = this.store.findBySocket(socketId);
    if (!found) return { room: null };

    const { room, player } = found;
    this.store.unbindSocket(socketId);
    room.players = room.players.filter((p) => p.id !== player.id);
    room.lastActivityAt = this.now();

    if (room.players.length === 0) {
      const deletedCode = room.code;
      this.store.delete(room.code);
      return { room: null, deletedCode };
    }

    if (room.hostId === player.id) {
      const nextHost = room.players.find((p) => p.connected) ?? room.players[0]!;
      room.hostId = nextHost.id;
    }

    if (room.status !== 'lobby') {
      if (room.revealTimer) {
        clearTimeout(room.revealTimer);
        room.revealTimer = undefined;
      }
      room.status = 'lobby';
      room.gameState = null;
    }

    return { room };
  }

  selectMode(socketId: string, mode: GameMode): RoomActionResult<void> {
    const found = this.store.findBySocket(socketId);
    if (!found) return { ok: false, error: 'No estás en una sala.' };

    const { room, player } = found;
    if (room.hostId !== player.id) {
      return { ok: false, error: 'Solo el anfitrión puede cambiar el modo de juego.' };
    }
    if (room.status !== 'lobby') {
      return { ok: false, error: 'Solo podés cambiar el modo en el lobby.' };
    }

    const meta = getModeMeta(mode);
    if (!meta || !meta.available) {
      return { ok: false, error: 'Ese modo todavía no está habilitado.' };
    }

    const engine = getGameEngine(mode);
    if (room.players.length > engine.maxPlayers) {
      return {
        ok: false,
        error: `Ese modo admite como máximo ${engine.maxPlayers} jugadores.`,
      };
    }

    room.mode = mode;
    room.lastActivityAt = this.now();
    return { ok: true, room, data: undefined };
  }

  updateUnoConfig(
    socketId: string,
    patch: Partial<UnoOriginalConfig>,
  ): RoomActionResult<void> {
    const found = this.store.findBySocket(socketId);
    if (!found) return { ok: false, error: 'No estás en una sala.' };

    const { room, player } = found;
    if (room.hostId !== player.id) {
      return { ok: false, error: 'Solo el anfitrión puede editar las reglas.' };
    }
    if (room.status !== 'lobby') {
      return { ok: false, error: 'Solo podés cambiar reglas en el lobby.' };
    }

    room.config = {
      ...room.config,
      unoOriginal: {
        ...room.config.unoOriginal,
        ...patch,
      },
    };
    room.lastActivityAt = this.now();
    return { ok: true, room, data: undefined };
  }

  startGame(socketId: string): RoomActionResult<void> {
    const found = this.store.findBySocket(socketId);
    if (!found) return { ok: false, error: 'No estás en una sala.' };

    const { room, player } = found;
    if (room.hostId !== player.id) {
      return { ok: false, error: 'Solo el anfitrión puede iniciar la partida.' };
    }
    if (room.status === 'playing') {
      return { ok: false, error: 'La partida ya está en curso.' };
    }

    const engine = getGameEngine(room.mode);
    if (
      room.players.length < engine.minPlayers ||
      room.players.length > engine.maxPlayers
    ) {
      return {
        ok: false,
        error: `Se necesitan entre ${engine.minPlayers} y ${engine.maxPlayers} jugadores.`,
      };
    }

    if (room.revealTimer) {
      clearTimeout(room.revealTimer);
      room.revealTimer = undefined;
    }

    const playerIds = room.players.map((p) => p.id);
    const playerNames: Record<string, string> = {};
    for (const p of room.players) {
      playerNames[p.id] = p.name;
    }

    room.gameState = engine.createInitialState(
      playerIds,
      playerNames,
      this.rng,
      room.config,
    );
    room.status = 'playing';
    room.lastActivityAt = this.now();

    return { ok: true, room, data: undefined };
  }

  applyGameAction(socketId: string, action: GameAction): RoomActionResult<void> {
    const found = this.store.findBySocket(socketId);
    if (!found) return { ok: false, error: 'No estás en una sala.' };

    const { room, player } = found;
    if (!room.gameState || room.status === 'lobby') {
      return { ok: false, error: 'No hay ninguna partida activa.' };
    }

    const engine = getGameEngine(room.mode);
    const result = engine.applyAction(room.gameState, player.id, action);
    if (!result.ok) {
      return { ok: false, error: result.error };
    }

    room.gameState = result.state;
    room.lastActivityAt = this.now();
    room.status = engine.isFinished(result.state) ? 'finished' : 'playing';

    if (room.revealTimer) {
      clearTimeout(room.revealTimer);
      room.revealTimer = undefined;
    }

    const revealId = engine.getPendingRevealId?.(result.state) ?? null;
    if (revealId !== null && this.revealAutoAdvanceMs > 0) {
      const code = room.code;
      const modeAtSchedule = room.mode;
      room.revealTimer = setTimeout(() => {
        const currentRoom = this.store.get(code);
        if (
          !currentRoom ||
          !currentRoom.gameState ||
          currentRoom.mode !== modeAtSchedule
        ) {
          return;
        }
        const currentEngine = getGameEngine(currentRoom.mode);
        if (currentEngine.getPendingRevealId?.(currentRoom.gameState) !== revealId) {
          return;
        }
        const nextState = currentEngine.autoAdvanceReveal?.(currentRoom.gameState);
        if (nextState) {
          currentRoom.gameState = nextState;
          currentRoom.status = currentEngine.isFinished(nextState)
            ? 'finished'
            : 'playing';
          currentRoom.revealTimer = undefined;
          this.onRoomUpdated?.(currentRoom);
        }
      }, this.revealAutoAdvanceMs);
    }

    return { ok: true, room, data: undefined };
  }

  sendChatMessage(
    socketId: string,
    rawText: string,
  ): RoomActionResult<ChatMessage> {
    const found = this.store.findBySocket(socketId);
    if (!found) return { ok: false, error: 'No estás en una sala.' };

    const text = rawText.trim().replace(/\s+/g, ' ');
    if (text.length === 0) {
      return { ok: false, error: 'Escribí un mensaje antes de enviar.' };
    }
    if (text.length > MAX_CHAT_LENGTH) {
      return {
        ok: false,
        error: `El mensaje no puede superar los ${MAX_CHAT_LENGTH} caracteres.`,
      };
    }

    const { room, player } = found;
    const message: ChatMessage = {
      id: crypto.randomUUID().slice(0, 8),
      playerId: player.id,
      playerName: player.name,
      text,
      sentAt: this.now(),
    };

    room.chatMessages = [...room.chatMessages, message].slice(-MAX_CHAT_MESSAGES);
    room.lastActivityAt = this.now();

    return { ok: true, room, data: message };
  }

  buildClientState(room: ServerRoom, viewerPlayerId: string): ClientRoomState {
    const engine = getGameEngine(room.mode);
    const cardCounts = room.gameState ? engine.getCardCounts(room.gameState) : {};

    const players: PublicPlayer[] = room.players.map((p) => ({
      id: p.id,
      name: p.name,
      connected: p.connected,
      isHost: p.id === room.hostId,
      cardCount: cardCounts[p.id] ?? 0,
    }));

    return {
      code: room.code,
      status: room.status,
      mode: room.mode,
      config: { unoOriginal: { ...room.config.unoOriginal } },
      myPlayerId: viewerPlayerId,
      players,
      game: room.gameState
        ? engine.toClientView(room.gameState, viewerPlayerId)
        : null,
      chatMessages: room.chatMessages.map((m) => ({ ...m })),
    };
  }

  cleanupInactiveRooms(ttlMs: number = ROOM_INACTIVITY_TTL_MS): string[] {
    const cutoff = this.now() - ttlMs;
    const removed: string[] = [];

    for (const room of Array.from(this.store.values())) {
      if (room.lastActivityAt < cutoff) {
        removed.push(room.code);
        this.store.delete(room.code);
        this.onRoomClosed?.(room.code, 'La sala se cerró por inactividad.');
      }
    }

    return removed;
  }
}
