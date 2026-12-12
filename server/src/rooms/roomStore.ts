import type { ChatMessage, GameMode, RoomConfig, RoomStatus } from '@uno-chamuyo/shared';
import type { AnyGameState } from '../games/registry.js';

export interface ServerPlayer {
  id: string;
  name: string;
  sessionToken: string;
  socketId: string | null;
  connected: boolean;
  disconnectedAt: number | null;
}

export interface ServerRoom {
  code: string;
  mode: GameMode;
  config: RoomConfig;
  status: RoomStatus;
  hostId: string;
  players: ServerPlayer[];
  gameState: AnyGameState | null;
  chatMessages: ChatMessage[];
  lastActivityAt: number;
  revealTimer?: ReturnType<typeof setTimeout>;
}

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 4;

export class RoomStore {
  private readonly rooms = new Map<string, ServerRoom>();
  private readonly socketIndex = new Map<string, { roomCode: string; playerId: string }>();

  generateUniqueCode(rng: () => number = Math.random): string {
    for (let attempt = 0; attempt < 200; attempt++) {
      let code = '';
      for (let i = 0; i < CODE_LENGTH; i++) {
        code += CODE_ALPHABET[Math.floor(rng() * CODE_ALPHABET.length)]!;
      }
      if (!this.rooms.has(code)) {
        return code;
      }
    }
    throw new Error('No se pudo generar un código de sala disponible.');
  }

  get(code: string): ServerRoom | undefined {
    return this.rooms.get(code.trim().toUpperCase());
  }

  set(room: ServerRoom): void {
    this.rooms.set(room.code, room);
  }

  delete(code: string): void {
    const room = this.rooms.get(code);
    if (!room) return;
    if (room.revealTimer) {
      clearTimeout(room.revealTimer);
    }
    for (const player of room.players) {
      if (player.socketId) {
        this.socketIndex.delete(player.socketId);
      }
    }
    this.rooms.delete(code);
  }

  bindSocket(socketId: string, roomCode: string, playerId: string): void {
    this.socketIndex.set(socketId, { roomCode, playerId });
  }

  unbindSocket(socketId: string): void {
    this.socketIndex.delete(socketId);
  }

  findBySocket(socketId: string): { room: ServerRoom; player: ServerPlayer } | null {
    const entry = this.socketIndex.get(socketId);
    if (!entry) return null;
    const room = this.rooms.get(entry.roomCode);
    if (!room) {
      this.socketIndex.delete(socketId);
      return null;
    }
    const player = room.players.find((p) => p.id === entry.playerId);
    if (!player) {
      this.socketIndex.delete(socketId);
      return null;
    }
    return { room, player };
  }

  values(): IterableIterator<ServerRoom> {
    return this.rooms.values();
  }

  size(): number {
    return this.rooms.size;
  }
}
