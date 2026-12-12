import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  AckResponse,
  ChatMessage,
  ClientRoomState,
  ClientToServerEvents,
  GameAction,
  GameMode,
  ServerToClientEvents,
  SessionCredentials,
  UnoOriginalConfig,
} from '@uno-chamuyo/shared';

type TypedClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const NICKNAME_STORAGE_KEY = 'uno_chamuyo_nickname_v1';
const TAB_SESSION_KEY = 'uno_chamuyo_tab_session_v1';

interface TabSession {
  roomCode?: string;
  sessionToken?: string;
}

function readSavedNickname(): string {
  try {
    return localStorage.getItem(NICKNAME_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function writeSavedNickname(nickname: string): void {
  try {
    localStorage.setItem(NICKNAME_STORAGE_KEY, nickname);
  } catch {
    // Ignorar errores de almacenamiento privado
  }
}

function readTabSession(): TabSession {
  try {
    const raw = sessionStorage.getItem(TAB_SESSION_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<TabSession>;
    return {
      roomCode: typeof parsed.roomCode === 'string' ? parsed.roomCode : undefined,
      sessionToken:
        typeof parsed.sessionToken === 'string' ? parsed.sessionToken : undefined,
    };
  } catch {
    return {};
  }
}

function writeTabSession(data: TabSession | null): void {
  try {
    if (!data || !data.roomCode || !data.sessionToken) {
      sessionStorage.removeItem(TAB_SESSION_KEY);
      return;
    }
    sessionStorage.setItem(TAB_SESSION_KEY, JSON.stringify(data));
  } catch {
    // Ignorar errores de almacenamiento privado
  }
}

function getRoomCodeFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') ?? '').trim().toUpperCase().slice(0, 4);
  } catch {
    return '';
  }
}

function setRoomCodeInUrl(code: string | null): void {
  try {
    const url = new URL(window.location.href);
    if (code) {
      url.searchParams.set('room', code);
    } else {
      url.searchParams.delete('room');
    }
    window.history.replaceState(null, '', url.toString());
  } catch {
    // Ignorar si history API no está disponible
  }
}

export interface UseGameSocketReturn {
  connected: boolean;
  reconnecting: boolean;
  room: ClientRoomState | null;
  chatMessages: ChatMessage[];
  error: string | null;
  savedNickname: string;
  initialRoomCode: string;
  clearError: () => void;
  createRoom: (nickname: string, mode?: GameMode) => Promise<boolean>;
  joinRoom: (roomCode: string, nickname: string) => Promise<boolean>;
  leaveRoom: () => Promise<void>;
  selectMode: (mode: GameMode) => Promise<boolean>;
  updateUnoConfig: (patch: Partial<UnoOriginalConfig>) => Promise<boolean>;
  startGame: () => Promise<boolean>;
  rematch: () => Promise<boolean>;
  sendAction: (action: GameAction) => Promise<boolean>;
  sendChatMessage: (text: string) => Promise<boolean>;
}

export function useGameSocket(): UseGameSocketReturn {
  const socketRef = useRef<TypedClientSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [room, setRoom] = useState<ClientRoomState | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState<string | null>(null);

  const initialNickname = useRef<string>(readSavedNickname());
  const urlRoomCode = useRef<string>(getRoomCodeFromUrl());

  const clearError = useCallback(() => setError(null), []);

  useEffect(() => {
    const socket: TypedClientSocket = io({
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 4000,
    });
    socketRef.current = socket;

    const tryReconnect = () => {
      const stored = readTabSession();
      const targetUrlRoom = getRoomCodeFromUrl();
      if (!stored.roomCode || !stored.sessionToken) return;
      if (targetUrlRoom && targetUrlRoom !== stored.roomCode) {
        writeTabSession(null);
        return;
      }

      setReconnecting(true);
      socket.emit(
        'room:reconnect',
        { roomCode: stored.roomCode, sessionToken: stored.sessionToken },
        (res) => {
          setReconnecting(false);
          if (!res.ok) {
            writeTabSession(null);
            setRoom(null);
          } else {
            setRoomCodeInUrl(res.data.roomCode);
          }
        },
      );
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && socket.connected) {
        socket.emit('room:sync');
      }
    };

    socket.on('connect', () => {
      setConnected(true);
      tryReconnect();
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('room:state', (nextState) => {
      setRoom(nextState);
      setChatMessages(nextState.chatMessages ?? []);
      setRoomCodeInUrl(nextState.code);
    });

    socket.on('chat:message', (msg) => {
      setChatMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg].slice(-50);
      });
    });

    socket.on('room:error', (payload) => {
      setError(payload.message);
    });

    socket.on('room:closed', (payload) => {
      writeTabSession(null);
      setRoom(null);
      setChatMessages([]);
      setRoomCodeInUrl(null);
      setError(payload.reason);
    });

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const createRoom = useCallback(
    (nickname: string, mode: GameMode = 'igual_o_mas_alto'): Promise<boolean> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket || !socket.connected) {
          setError('Sin conexión con el servidor. Intentá en un instante.');
          resolve(false);
          return;
        }
        setError(null);
        socket.emit(
          'room:create',
          { nickname, mode },
          (res: AckResponse<SessionCredentials>) => {
            if (!res.ok) {
              setError(res.error);
              resolve(false);
              return;
            }
            writeSavedNickname(nickname.trim());
            writeTabSession({
              roomCode: res.data.roomCode,
              sessionToken: res.data.sessionToken,
            });
            setRoomCodeInUrl(res.data.roomCode);
            resolve(true);
          },
        );
      });
    },
    [],
  );

  const joinRoom = useCallback(
    (roomCode: string, nickname: string): Promise<boolean> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket || !socket.connected) {
          setError('Sin conexión con el servidor. Intentá en un instante.');
          resolve(false);
          return;
        }
        setError(null);
        socket.emit(
          'room:join',
          { roomCode: roomCode.trim().toUpperCase(), nickname },
          (res: AckResponse<SessionCredentials>) => {
            if (!res.ok) {
              setError(res.error);
              resolve(false);
              return;
            }
            writeSavedNickname(nickname.trim());
            writeTabSession({
              roomCode: res.data.roomCode,
              sessionToken: res.data.sessionToken,
            });
            setRoomCodeInUrl(res.data.roomCode);
            resolve(true);
          },
        );
      });
    },
    [],
  );

  const leaveRoom = useCallback((): Promise<void> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      writeTabSession(null);
      setRoomCodeInUrl(null);
      setRoom(null);
      setChatMessages([]);
      setError(null);
      if (!socket || !socket.connected) {
        resolve();
        return;
      }
      socket.emit('room:leave', () => resolve());
    });
  }, []);

  const selectMode = useCallback((mode: GameMode): Promise<boolean> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket) {
        resolve(false);
        return;
      }
      socket.emit('room:select_mode', { mode }, (res) => {
        if (!res.ok) {
          setError(res.error);
          resolve(false);
          return;
        }
        resolve(true);
      });
    });
  }, []);

  const updateUnoConfig = useCallback(
    (patch: Partial<UnoOriginalConfig>): Promise<boolean> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket) {
          resolve(false);
          return;
        }
        socket.emit('room:update_config', { unoOriginal: patch }, (res) => {
          if (!res.ok) {
            setError(res.error);
            resolve(false);
            return;
          }
          resolve(true);
        });
      });
    },
    [],
  );

  const startGame = useCallback((): Promise<boolean> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket) {
        resolve(false);
        return;
      }
      setError(null);
      socket.emit('game:start', (res) => {
        if (!res.ok) {
          setError(res.error);
          resolve(false);
          return;
        }
        resolve(true);
      });
    });
  }, []);

  const rematch = useCallback((): Promise<boolean> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket) {
        resolve(false);
        return;
      }
      setError(null);
      socket.emit('game:rematch', (res) => {
        if (!res.ok) {
          setError(res.error);
          resolve(false);
          return;
        }
        resolve(true);
      });
    });
  }, []);

  const sendAction = useCallback((action: GameAction): Promise<boolean> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket) {
        resolve(false);
        return;
      }
      setError(null);
      socket.emit('game:action', { action }, (res) => {
        if (!res.ok) {
          setError(res.error);
          resolve(false);
          return;
        }
        resolve(true);
      });
    });
  }, []);

  const sendChatMessage = useCallback((text: string): Promise<boolean> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket || !socket.connected) {
        resolve(false);
        return;
      }
      socket.emit('chat:send', { text }, (res) => {
        if (!res.ok) {
          setError(res.error);
          resolve(false);
          return;
        }
        resolve(true);
      });
    });
  }, []);

  return {
    connected,
    reconnecting,
    room,
    chatMessages,
    error,
    savedNickname: initialNickname.current,
    initialRoomCode: urlRoomCode.current,
    clearError,
    createRoom,
    joinRoom,
    leaveRoom,
    selectMode,
    updateUnoConfig,
    startGame,
    rematch,
    sendAction,
    sendChatMessage,
  };
}
