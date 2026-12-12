import type { GameMode, UnoOriginalConfig } from './modes.js';
import type { ChatMessage, ClientRoomState, GameAction } from './state.js';

export type AckResponse<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface SessionCredentials {
  roomCode: string;
  playerId: string;
  sessionToken: string;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: { nickname: string; mode?: GameMode },
    ack: (res: AckResponse<SessionCredentials>) => void,
  ) => void;
  'room:join': (
    payload: { roomCode: string; nickname: string },
    ack: (res: AckResponse<SessionCredentials>) => void,
  ) => void;
  'room:reconnect': (
    payload: { roomCode: string; sessionToken: string },
    ack: (res: AckResponse<{ roomCode: string; playerId: string }>) => void,
  ) => void;
  'room:sync': () => void;
  'room:leave': (ack?: (res: AckResponse<void>) => void) => void;
  'room:select_mode': (
    payload: { mode: GameMode },
    ack: (res: AckResponse<void>) => void,
  ) => void;
  'room:update_config': (
    payload: { unoOriginal: Partial<UnoOriginalConfig> },
    ack: (res: AckResponse<void>) => void,
  ) => void;
  'game:start': (ack: (res: AckResponse<void>) => void) => void;
  'game:action': (
    payload: { action: GameAction },
    ack: (res: AckResponse<void>) => void,
  ) => void;
  'game:rematch': (ack: (res: AckResponse<void>) => void) => void;
  'chat:send': (
    payload: { text: string },
    ack: (res: AckResponse<void>) => void,
  ) => void;
}

export interface ServerToClientEvents {
  'room:state': (state: ClientRoomState) => void;
  'room:error': (payload: { message: string }) => void;
  'room:closed': (payload: { reason: string }) => void;
  'chat:message': (message: ChatMessage) => void;
}
