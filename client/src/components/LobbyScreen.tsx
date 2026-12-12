import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  GAME_MODES,
  type ClientRoomState,
  type GameMode,
  type UnoOriginalConfig,
} from '@uno-chamuyo/shared';
import { haptic } from '../utils/sound';

interface LobbyScreenProps {
  room: ClientRoomState;
  error: string | null;
  muted: boolean;
  unreadChatCount: number;
  onToggleMute: () => void;
  onOpenChat: () => void;
  onSelectMode: (mode: GameMode) => Promise<boolean>;
  onUpdateUnoConfig: (patch: Partial<UnoOriginalConfig>) => Promise<boolean>;
  onStartGame: () => Promise<boolean>;
  onLeaveRoom: () => Promise<void>;
}

export function LobbyScreen({
  room,
  error,
  muted,
  unreadChatCount,
  onToggleMute,
  onOpenChat,
  onSelectMode,
  onUpdateUnoConfig,
  onStartGame,
  onLeaveRoom,
}: LobbyScreenProps) {
  const [copied, setCopied] = useState(false);
  const [starting, setStarting] = useState(false);

  const me = room.players.find((p) => p.id === room.myPlayerId);
  const isHost = Boolean(me?.isHost);
  const currentMeta = GAME_MODES.find((m) => m.id === room.mode);
  const maxPlayers = currentMeta?.maxPlayers ?? 6;
  const canStart = isHost && room.players.length >= 2;
  const canNativeShare =
    typeof navigator !== 'undefined' && 'share' in navigator;

  const shareUrl = `${window.location.origin}/?room=${room.code}`;

  const handleCopyLink = async () => {
    haptic(10);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('Copiá este link para invitar amigos:', shareUrl);
    }
  };

  const handleNativeShare = async () => {
    haptic(10);
    try {
      await navigator.share({
        title: 'UNO & Chamuyo Online',
        text: `Sumate a mi sala (${room.code}) en UNO & Chamuyo:`,
        url: shareUrl,
      });
    } catch {
      // Usuario canceló
    }
  };

  const handleStart = async () => {
    haptic(16);
    setStarting(true);
    try {
      await onStartGame();
    } finally {
      setStarting(false);
    }
  };

  const unoCfg = room.config.unoOriginal;

  return (
    <motion.main
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="min-h-dvh flex flex-col items-center px-4 py-6 safe-bottom"
    >
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
              Sala de espera
            </p>
            <h1 className="text-3xl font-mono font-extrabold tracking-widest">
              {room.code}
            </h1>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenChat}
              className="text-xs px-3 py-2 rounded-xl border cursor-pointer flex items-center gap-1"
              style={{
                borderColor:
                  unreadChatCount > 0
                    ? 'var(--accent-gold)'
                    : 'var(--border-subtle)',
                color:
                  unreadChatCount > 0
                    ? 'var(--accent-gold)'
                    : 'var(--ink-primary)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <span>Chat</span>
              {unreadChatCount > 0 && (
                <span
                  className="px-1.5 rounded-full text-[10px] font-black"
                  style={{
                    backgroundColor: 'var(--accent-gold)',
                    color: 'var(--ink-dark)',
                  }}
                >
                  {unreadChatCount > 9 ? '9+' : unreadChatCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
              className="text-xs px-3 py-2 rounded-xl border cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              {muted ? 'Mute' : 'Sonido'}
            </button>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="text-sm px-3 py-2 rounded-xl border cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              Salir
            </button>
          </div>
        </div>

        <div
          className="rounded-2xl p-4 border space-y-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold">Invitá por WhatsApp</p>
            <p
              className="text-xs truncate mt-0.5"
              style={{ color: 'var(--ink-muted)' }}
            >
              {shareUrl}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
              style={{
                backgroundColor: copied
                  ? 'var(--accent-ok)'
                  : 'var(--bg-elevated)',
                color: 'var(--ink-primary)',
              }}
            >
              {copied ? 'Link copiado' : 'Copiar link'}
            </button>
            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-gold)',
                  color: 'var(--ink-dark)',
                }}
              >
                Compartir
              </button>
            )}
          </div>
        </div>

        <section
          className="rounded-2xl p-4 border space-y-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">
              Jugadores ({room.players.length}/{maxPlayers})
            </h2>
            <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              Mínimo 2 para empezar
            </span>
          </div>

          <ul className="space-y-2">
            {room.players.map((p) => (
              <motion.li
                key={p.id}
                layout
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl"
                style={{ backgroundColor: 'var(--bg-table)' }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold truncate">
                    {p.name}
                    {p.id === room.myPlayerId ? ' (vos)' : ''}
                  </span>
                  {p.isHost && (
                    <span
                      className="text-xs px-2 py-0.5 rounded-md font-semibold"
                      style={{
                        backgroundColor: 'rgba(240, 180, 41, 0.16)',
                        color: 'var(--accent-gold)',
                      }}
                    >
                      Host
                    </span>
                  )}
                </div>
                <span
                  className="text-xs"
                  style={{
                    color: p.connected
                      ? 'var(--accent-ok)'
                      : 'var(--ink-muted)',
                  }}
                >
                  {p.connected ? 'Conectado' : 'Reconectando...'}
                </span>
              </motion.li>
            ))}
          </ul>
        </section>

        <section
          className="rounded-2xl p-4 border space-y-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Modo de juego</h2>
            {!isHost && (
              <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Elige el host
              </span>
            )}
          </div>
          <div className="space-y-2">
            {GAME_MODES.map((m) => {
              const active = room.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={!m.available || !isHost}
                  onClick={() => {
                    haptic(8);
                    void onSelectMode(m.id);
                  }}
                  className="w-full text-left p-3 rounded-xl border cursor-pointer disabled:cursor-default"
                  style={{
                    backgroundColor: active
                      ? 'var(--bg-elevated)'
                      : 'var(--bg-table)',
                    borderColor: active
                      ? 'var(--accent-gold)'
                      : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm">{m.name}</span>
                    <span
                      className="text-xs px-2 py-0.5 rounded-md"
                      style={{
                        backgroundColor: active
                          ? 'rgba(240, 180, 41, 0.18)'
                          : 'rgba(255,255,255,0.06)',
                        color: active
                          ? 'var(--accent-gold)'
                          : 'var(--ink-muted)',
                      }}
                    >
                      {active ? 'Elegido' : `${m.minPlayers}–${m.maxPlayers} jug.`}
                    </span>
                  </div>
                  <p
                    className="text-xs mt-1"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {m.shortDescription}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Switches configurables de UNO Original */}
          {room.mode === 'uno_original' && (
            <div
              className="pt-3 mt-3 border-t space-y-2.5"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <p
                className="text-xs font-bold"
                style={{ color: 'var(--accent-gold)' }}
              >
                Reglas de UNO Original
              </p>

              {(
                [
                  {
                    key: 'stackDrawCards',
                    label: 'Acumular +2 y +4',
                    desc: 'Permite responder un +2 con otro +2/+4 y sumar el castigo.',
                  },
                  {
                    key: 'drawUntilPlayable',
                    label: 'Robar hasta poder jugar',
                    desc: 'Si está apagado, robás 1 sola carta y pasás si no sirve.',
                  },
                  {
                    key: 'unoPenalty',
                    label: 'Botón "¡UNO!" obligatorio (+2)',
                    desc: 'Si olvidás gritar ¡UNO! al quedar con 1 carta, te pueden atrapar.',
                  },
                ] as const
              ).map((item) => {
                const checked = unoCfg[item.key];
                return (
                  <label
                    key={item.key}
                    className="flex items-start justify-between gap-3 p-2.5 rounded-xl"
                    style={{ backgroundColor: 'var(--bg-table)' }}
                  >
                    <div className="min-w-0">
                      <span className="block text-xs font-bold">
                        {item.label}
                      </span>
                      <span
                        className="block text-[11px] mt-0.5"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {item.desc}
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!isHost}
                      onChange={(e) => {
                        haptic(8);
                        void onUpdateUnoConfig({ [item.key]: e.target.checked });
                      }}
                      className="mt-1 h-4 w-4 accent-amber-400 cursor-pointer disabled:cursor-default"
                    />
                  </label>
                );
              })}
            </div>
          )}
        </section>

        {error && (
          <p
            role="alert"
            className="text-sm rounded-xl px-3 py-2.5 border"
            style={{
              backgroundColor: 'rgba(224, 70, 56, 0.12)',
              borderColor: 'var(--accent-danger)',
              color: '#ffb4ac',
            }}
          >
            {error}
          </p>
        )}

        {isHost ? (
          <button
            type="button"
            disabled={!canStart || starting}
            onClick={handleStart}
            className="w-full py-3.5 rounded-xl font-bold text-base cursor-pointer disabled:opacity-45"
            style={{
              backgroundColor: 'var(--accent-gold)',
              color: 'var(--ink-dark)',
            }}
          >
            {starting
              ? 'Repartiendo cartas...'
              : canStart
                ? 'Empezar partida'
                : 'Esperando al menos 1 rival...'}
          </button>
        ) : (
          <div
            className="text-center text-sm py-3 rounded-xl border"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            Esperando a que el anfitrión inicie la partida...
          </div>
        )}
      </div>
    </motion.main>
  );
}
