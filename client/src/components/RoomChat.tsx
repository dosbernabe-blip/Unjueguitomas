import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ChatMessage } from '@uno-chamuyo/shared';
import { haptic } from '../utils/sound';

interface RoomChatProps {
  open: boolean;
  myPlayerId: string;
  messages: ChatMessage[];
  toastMessage: ChatMessage | null;
  onDismissToast: () => void;
  onOpen: () => void;
  onClose: () => void;
  onSend: (text: string) => Promise<boolean>;
}

const QUICK_REPLIES = [
  'Jaja 😂',
  'Mentira 👀',
  'Mmm...',
  'Buena jugada',
  '¡Vamos!',
] as const;

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function RoomChat({
  open,
  myPlayerId,
  messages,
  toastMessage,
  onDismissToast,
  onOpen,
  onClose,
  onSend,
}: RoomChatProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages.length]);

  const submitText = async (raw: string) => {
    const clean = raw.trim();
    if (!clean || sending) return;
    haptic(8);
    setSending(true);
    try {
      const ok = await onSend(clean);
      if (ok && raw === draft) {
        setDraft('');
      }
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitText(draft);
  };

  return (
    <>
      {/* Toast flotante en vivo cuando llega un mensaje y el chat está cerrado */}
      <AnimatePresence>
        {!open && toastMessage && (
          <motion.div
            key={toastMessage.id}
            initial={{ opacity: 0, y: -14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="fixed top-14 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-1.5rem)] max-w-sm"
          >
            <div
              className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl border shadow-xl cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--accent-gold)',
              }}
              onClick={() => {
                haptic(8);
                onOpen();
              }}
              role="status"
            >
              <p className="text-xs truncate">
                <strong style={{ color: 'var(--accent-gold)' }}>
                  {toastMessage.playerName}:
                </strong>{' '}
                <span style={{ color: 'var(--ink-primary)' }}>
                  {toastMessage.text}
                </span>
              </p>
              <button
                type="button"
                aria-label="Cerrar aviso"
                onClick={(e) => {
                  e.stopPropagation();
                  onDismissToast();
                }}
                className="text-[11px] px-1.5 py-0.5 rounded cursor-pointer shrink-0"
                style={{ color: 'var(--ink-muted)' }}
              >
                ✕
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Panel de mini chat */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-40 flex items-end sm:justify-end p-2.5 sm:p-4 safe-bottom"
            style={{ backgroundColor: 'rgba(7, 13, 10, 0.55)' }}
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-label="Mini chat de la sala"
          >
            <motion.div
              initial={{ y: 40, opacity: 0, scale: 0.97 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 28, opacity: 0, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:w-96 h-[62dvh] max-h-[460px] rounded-2xl border flex flex-col overflow-hidden shadow-2xl"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
            >
              {/* Cabecera del chat */}
              <div
                className="flex items-center justify-between px-4 py-2.5 border-b"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <span className="text-sm font-extrabold">Chat de sala</span>
                <button
                  type="button"
                  onClick={onClose}
                  className="text-xs px-2.5 py-1 rounded-lg border cursor-pointer"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-secondary)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  Cerrar
                </button>
              </div>

              {/* Lista de mensajes */}
              <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2">
                {messages.length === 0 ? (
                  <p
                    className="text-xs text-center py-8"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Todavía no hay mensajes. ¡Mandá el primero!
                  </p>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.playerId === myPlayerId;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isMine ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className="max-w-[82%] rounded-2xl px-3 py-2 text-sm border"
                          style={{
                            backgroundColor: isMine
                              ? 'var(--bg-elevated)'
                              : 'var(--bg-table)',
                            borderColor: isMine
                              ? 'rgba(240, 180, 41, 0.35)'
                              : 'var(--border-subtle)',
                          }}
                        >
                          {!isMine && (
                            <span
                              className="block text-[11px] font-bold mb-0.5"
                              style={{ color: 'var(--accent-gold)' }}
                            >
                              {msg.playerName}
                            </span>
                          )}
                          <p className="break-words leading-snug">{msg.text}</p>
                        </div>
                        <span
                          className="text-[10px] mt-0.5 px-1"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {formatTime(msg.sentAt)}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={listEndRef} />
              </div>

              {/* Respuestas rápidas de 1 toque */}
              <div
                className="hand-scroll flex gap-1.5 overflow-x-auto px-3 py-2 border-t"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {QUICK_REPLIES.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    disabled={sending}
                    onClick={() => void submitText(phrase)}
                    className="shrink-0 text-xs px-2.5 py-1 rounded-full border cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--bg-table)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    {phrase}
                  </button>
                ))}
              </div>

              {/* Input de mensaje */}
              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-2 p-2.5 border-t"
                style={{
                  backgroundColor: 'var(--bg-table)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <input
                  type="text"
                  maxLength={200}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Escribí un mensaje..."
                  className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm border"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  className="px-3.5 py-2 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-45 shrink-0"
                  style={{
                    backgroundColor: 'var(--accent-gold)',
                    color: 'var(--ink-dark)',
                  }}
                >
                  Enviar
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
