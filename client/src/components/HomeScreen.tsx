import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';

interface HomeScreenProps {
  connected: boolean;
  reconnecting: boolean;
  savedNickname: string;
  initialRoomCode: string;
  error: string | null;
  onCreateRoom: (nickname: string) => Promise<boolean>;
  onJoinRoom: (roomCode: string, nickname: string) => Promise<boolean>;
  onClearError: () => void;
}

export function HomeScreen({
  connected,
  reconnecting,
  savedNickname,
  initialRoomCode,
  error,
  onCreateRoom,
  onJoinRoom,
  onClearError,
}: HomeScreenProps) {
  const [tab, setTab] = useState<'create' | 'join'>(
    initialRoomCode ? 'join' : 'create',
  );
  const [nickname, setNickname] = useState(savedNickname);
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (tab === 'create') {
        await onCreateRoom(nickname);
      } else {
        await onJoinRoom(roomCode, nickname);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.main
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="min-h-dvh flex flex-col items-center justify-center px-4 py-8 safe-bottom"
    >
      <div className="w-full max-w-md space-y-6">
        <header className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs px-2.5 py-1 rounded-full border"
               style={{
                 borderColor: 'var(--border-subtle)',
                 backgroundColor: 'var(--bg-surface)',
                 color: 'var(--ink-secondary)',
               }}>
            <span>{connected ? 'Servidor listo' : 'Conectando...'}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
            UNO &amp; Chamuyo
          </h1>
          <p className="text-base" style={{ color: 'var(--ink-secondary)' }}>
            Armá una sala, mandá el link por WhatsApp y jugá al engaño en tiempo real.
          </p>
        </header>

        {reconnecting && (
          <div
            className="rounded-xl p-3 text-sm border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--accent-gold)',
              color: 'var(--accent-gold)',
            }}
          >
            Recuperando tu última partida...
          </div>
        )}

        <section
          className="rounded-2xl p-5 border space-y-5 shadow-xl"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded-xl"
            style={{ backgroundColor: 'var(--bg-table)' }}
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'create'}
              onClick={() => {
                setTab('create');
                onClearError();
              }}
              className="py-2.5 text-sm font-semibold rounded-lg cursor-pointer"
              style={{
                backgroundColor:
                  tab === 'create' ? 'var(--bg-elevated)' : 'transparent',
                color:
                  tab === 'create' ? 'var(--ink-primary)' : 'var(--ink-muted)',
              }}
            >
              Crear sala
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'join'}
              onClick={() => {
                setTab('join');
                onClearError();
              }}
              className="py-2.5 text-sm font-semibold rounded-lg cursor-pointer"
              style={{
                backgroundColor:
                  tab === 'join' ? 'var(--bg-elevated)' : 'transparent',
                color:
                  tab === 'join' ? 'var(--ink-primary)' : 'var(--ink-muted)',
              }}
            >
              Unirme con código
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="nickname-input"
                className="block text-sm font-medium"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Tu apodo
              </label>
              <input
                id="nickname-input"
                type="text"
                maxLength={20}
                required
                autoFocus
                placeholder="Ej. Berni"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="w-full rounded-xl px-4 py-3 text-base border"
                style={{
                  backgroundColor: 'var(--bg-table)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              />
            </div>

            {tab === 'join' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="room-code-input"
                  className="block text-sm font-medium"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Código de sala (4 caracteres)
                </label>
                <input
                  id="room-code-input"
                  type="text"
                  maxLength={4}
                  required
                  placeholder="K8MP"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  className="w-full rounded-xl px-4 py-3 text-lg font-mono font-bold tracking-widest uppercase border"
                  style={{
                    backgroundColor: 'var(--bg-table)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />
              </div>
            )}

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

            <button
              type="submit"
              disabled={!connected || busy}
              className="w-full py-3.5 rounded-xl font-bold text-base cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--accent-gold)',
                color: 'var(--ink-dark)',
              }}
            >
              {busy
                ? 'Entrando...'
                : tab === 'create'
                  ? 'Crear sala nueva'
                  : 'Entrar a la sala'}
            </button>
          </form>
        </section>

        <p className="text-xs text-center" style={{ color: 'var(--ink-muted)' }}>
          Sin registro. Las cartas ocultas y el mazo se validan exclusivamente en el servidor.
        </p>
      </div>
    </motion.main>
  );
}
