interface RoomTopBarProps {
  roomCode: string;
  subtitle: string;
  muted: boolean;
  unreadChatCount: number;
  onToggleMute: () => void;
  onOpenChat: () => void;
  onOpenRules: () => void;
  onLeaveRoom: () => void;
}

export function RoomTopBar({
  roomCode,
  subtitle,
  muted,
  unreadChatCount,
  onToggleMute,
  onOpenChat,
  onOpenRules,
  onLeaveRoom,
}: RoomTopBarProps) {
  return (
    <header className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg border shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--accent-gold)',
          }}
        >
          {roomCode}
        </span>
        <span className="text-xs truncate" style={{ color: 'var(--ink-muted)' }}>
          {subtitle}
        </span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenChat}
          className="relative text-xs px-2.5 py-1.5 rounded-lg border cursor-pointer flex items-center gap-1"
          style={{
            borderColor:
              unreadChatCount > 0 ? 'var(--accent-gold)' : 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            color:
              unreadChatCount > 0 ? 'var(--accent-gold)' : 'var(--ink-primary)',
          }}
        >
          <span>Chat</span>
          {unreadChatCount > 0 && (
            <span
              className="px-1.5 py-0.2 rounded-full text-[10px] font-black leading-tight"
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
          onClick={onOpenRules}
          className="text-xs px-2.5 py-1.5 rounded-lg border cursor-pointer"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--ink-secondary)',
          }}
        >
          Reglas
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
          className="text-xs px-2.5 py-1.5 rounded-lg border cursor-pointer"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            color: muted ? 'var(--ink-muted)' : 'var(--ink-secondary)',
          }}
        >
          {muted ? 'Mute' : 'Sonido'}
        </button>

        <button
          type="button"
          onClick={onLeaveRoom}
          className="text-xs px-2.5 py-1.5 rounded-lg border cursor-pointer"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--ink-secondary)',
          }}
        >
          Salir
        </button>
      </div>
    </header>
  );
}
