import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  UNO_COLORS,
  UNO_COLOR_LABELS,
  type Card,
  type ClientRoomState,
  type ElRegaloView,
  type GameAction,
  type UnoColor,
} from '@uno-chamuyo/shared';
import { haptic, soundEngine } from '../utils/sound';
import { CardStack } from './CardStack';
import { RulesModal } from './RulesModal';
import { UnoCard } from './UnoCard';

interface ElRegaloTableProps {
  room: ClientRoomState;
  game: ElRegaloView;
  error: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onSendAction: (action: GameAction) => Promise<boolean>;
  onRematch: () => Promise<boolean>;
  onLeaveRoom: () => Promise<void>;
}

const COLOR_VAR: Record<UnoColor, string> = {
  red: 'var(--card-red)',
  blue: 'var(--card-blue)',
  green: 'var(--card-green)',
  yellow: 'var(--card-yellow)',
};

function TableColorCounters({ cards }: { cards: Card[] }) {
  return (
    <div className="flex items-center gap-1.5 mt-1.5">
      {UNO_COLORS.map((color) => {
        const count = cards.filter((c) => c.color === color).length;
        const danger = count >= 3;
        return (
          <span
            key={color}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-extrabold border"
            style={{
              backgroundColor:
                count > 0 ? 'rgba(255,255,255,0.06)' : 'transparent',
              borderColor: danger ? 'var(--accent-danger)' : 'var(--border-subtle)',
              opacity: count > 0 ? 1 : 0.4,
            }}
            title={`${UNO_COLOR_LABELS[color]}: ${count}/4`}
          >
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{ backgroundColor: COLOR_VAR[color] }}
            />
            <span>{count}</span>
          </span>
        );
      })}
    </div>
  );
}

export function ElRegaloTable({
  room,
  game,
  error,
  muted,
  onToggleMute,
  onSendAction,
  onRematch,
  onLeaveRoom,
}: ElRegaloTableProps) {
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [targetId, setTargetId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const me = room.players.find((p) => p.id === room.myPlayerId);
  const isHost = Boolean(me?.isHost);
  const opponents = room.players.filter((p) => p.id !== room.myPlayerId);
  const isMyTurn = game.turnPlayerId === room.myPlayerId;

  const canOffer = game.allowedActions.includes('offer_gift');
  const canRespond = game.allowedActions.includes('respond_gift');

  const nameOf = (id: string | null) =>
    room.players.find((p) => p.id === id)?.name ?? 'Jugador';

  const prevRef = useRef({
    hasPending: Boolean(game.pendingGift),
    revealId: game.lastReveal?.revealId ?? 0,
    turnPlayerId: game.turnPlayerId,
    phase: game.phase,
  });

  useEffect(() => {
    const prev = prevRef.current;
    const hasPending = Boolean(game.pendingGift);
    if (hasPending && !prev.hasPending) {
      soundEngine.playCard();
    }
    const revId = game.lastReveal?.revealId ?? 0;
    if (revId > prev.revealId && game.lastReveal) {
      soundEngine.playReveal(!game.lastReveal.responderCorrect);
      haptic(22);
    }
    if (game.phase === 'finished' && prev.phase !== 'finished') {
      if (game.loserId !== room.myPlayerId) {
        soundEngine.playWin();
      }
    } else if (
      game.turnPlayerId === room.myPlayerId &&
      prev.turnPlayerId !== room.myPlayerId &&
      (game.phase === 'choosing_gift' || game.phase === 'awaiting_response')
    ) {
      soundEngine.playYourTurn();
      haptic(10);
    }
    prevRef.current = {
      hasPending,
      revealId: revId,
      turnPlayerId: game.turnPlayerId,
      phase: game.phase,
    };
  }, [
    game.pendingGift,
    game.lastReveal,
    game.turnPlayerId,
    game.phase,
    game.loserId,
    room.myPlayerId,
  ]);

  const openGiftModal = (card: Card) => {
    haptic(8);
    setSelectedCard(card);
    setTargetId(opponents[0]?.id ?? '');
  };

  const handleConfirmOffer = async (declaredColor: UnoColor) => {
    if (!selectedCard || !targetId || submitting) return;
    haptic(14);
    setSubmitting(true);
    try {
      const ok = await onSendAction({
        type: 'offer_gift',
        cardId: selectedCard.id,
        targetPlayerId: targetId,
        declaredColor,
      });
      if (ok) setSelectedCard(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRespond = async (believes: boolean) => {
    if (submitting) return;
    soundEngine.playChallenge();
    haptic(20);
    setSubmitting(true);
    try {
      await onSendAction({ type: 'respond_gift', believes });
    } finally {
      setSubmitting(false);
    }
  };

  const myTableCards = game.tableCards[room.myPlayerId] ?? [];

  return (
    <div className="min-h-dvh flex flex-col justify-between max-w-2xl mx-auto px-3 pt-3 sm:px-5 sm:pt-4 gap-3 safe-bottom">
      {/* Header */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--accent-gold)',
            }}
          >
            {room.code}
          </span>
          <span className="text-xs truncate" style={{ color: 'var(--ink-muted)' }}>
            El Regalo · R{game.roundNumber}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowRules(true)}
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

      {/* Rivales + sus cartas boca arriba (4 iguales = pierde) */}
      <section aria-label="Rivales" className="flex flex-wrap justify-center gap-2">
        {opponents.map((opp) => {
          const oppTurn =
            game.phase !== 'finished' && game.turnPlayerId === opp.id;
          const oppTable = game.tableCards[opp.id] ?? [];
          return (
            <div
              key={opp.id}
              className="px-3.5 py-2 rounded-xl border min-w-[164px]"
              style={{
                backgroundColor: oppTurn
                  ? 'var(--bg-elevated)'
                  : 'var(--bg-surface)',
                borderColor: oppTurn
                  ? 'var(--accent-gold)'
                  : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold truncate">{opp.name}</p>
                <span
                  className="text-xs font-extrabold px-2 py-0.5 rounded-md"
                  style={{ backgroundColor: 'var(--bg-table)' }}
                >
                  {opp.cardCount} en mano
                </span>
              </div>
              <TableColorCounters cards={oppTable} />
            </div>
          );
        })}
      </section>

      {/* Mesa central */}
      <main
        className="flex-1 flex flex-col items-center justify-center rounded-2xl p-4 sm:p-6 border gap-4 shadow-inner"
        style={{
          backgroundColor: 'rgba(19, 36, 29, 0.85)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {game.phase === 'finished' ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center space-y-4 py-4"
          >
            <p className="text-sm font-semibold" style={{ color: 'var(--accent-gold)' }}>
              Partida terminada
            </p>
            <h1 className="text-3xl font-black">
              {game.loserId === room.myPlayerId
                ? 'Perdiste la partida'
                : game.winnerId === room.myPlayerId
                  ? '¡Ganaste la partida!'
                  : `Perdió ${nameOf(game.loserId)}`}
            </h1>
            {game.lastEventMessage && (
              <p className="text-sm max-w-xs mx-auto" style={{ color: 'var(--ink-secondary)' }}>
                {game.lastEventMessage}
              </p>
            )}
            {isHost ? (
              <button
                type="button"
                onClick={() => void onRematch()}
                className="px-6 py-3 rounded-xl font-bold text-base cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-gold)',
                  color: 'var(--ink-dark)',
                }}
              >
                Jugar revancha
              </button>
            ) : (
              <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                Esperando revancha del host...
              </p>
            )}
          </motion.div>
        ) : (
          <>
            <div className="flex items-center justify-center gap-8 sm:gap-12">
              <div className="flex flex-col items-center gap-2">
                <CardStack
                  count={game.hiddenCardsCount}
                  size="sm"
                  badgeTone="neutral"
                  emptyLabel="0"
                />
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Ocultas
                </span>
              </div>

              <div className="flex flex-col items-center gap-2">
                {game.pendingGift ? (
                  <motion.div
                    initial={{ y: -24, opacity: 0, rotate: -6 }}
                    animate={{ y: 0, opacity: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                  >
                    <UnoCard faceDown size="md" />
                  </motion.div>
                ) : (
                  <div
                    className="w-[70px] h-[106px] rounded-xl border-2 border-dashed flex items-center justify-center text-xs text-center px-2"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    Regalo
                  </div>
                )}
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Sobre la mesa
                </span>
              </div>
            </div>

            {game.pendingGift ? (
              <div className="text-center space-y-1.5">
                <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  {nameOf(game.pendingGift.giverId)} le dice a{' '}
                  {nameOf(game.pendingGift.targetPlayerId)}:
                </p>
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border"
                  style={{
                    backgroundColor: 'var(--bg-table)',
                    borderColor: COLOR_VAR[game.pendingGift.declaredColor],
                  }}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full"
                    style={{
                      backgroundColor: COLOR_VAR[game.pendingGift.declaredColor],
                    }}
                  />
                  <span className="text-lg font-black">
                    Es {UNO_COLOR_LABELS[game.pendingGift.declaredColor]}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-sm font-semibold text-center" style={{ color: 'var(--ink-secondary)' }}>
                {canOffer
                  ? 'Elegí una carta de tu mano para regalar'
                  : `${nameOf(game.turnPlayerId)} está eligiendo un regalo...`}
              </p>
            )}

            {game.lastEventMessage && (
              <p className="text-xs text-center max-w-md" style={{ color: 'var(--ink-muted)' }}>
                {game.lastEventMessage}
              </p>
            )}
          </>
        )}
      </main>

      {error && (
        <p
          role="alert"
          className="text-xs text-center rounded-xl px-3 py-2 border"
          style={{
            backgroundColor: 'rgba(224, 70, 56, 0.12)',
            borderColor: 'var(--accent-danger)',
            color: '#ffb4ac',
          }}
        >
          {error}
        </p>
      )}

      {/* Acciones de respuesta + Tu mesa + Tu mano */}
      {game.phase !== 'finished' && (
        <section className="space-y-2.5">
          {canRespond && (
            <div className="grid grid-cols-2 gap-2.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={submitting}
                onClick={() => handleRespond(true)}
                className="py-3.5 rounded-xl font-extrabold text-sm cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--accent-ok)',
                  color: 'var(--ink-dark)',
                }}
              >
                Te creo
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={submitting}
                onClick={() => handleRespond(false)}
                className="py-3.5 rounded-xl font-extrabold text-sm cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--accent-danger)',
                  color: 'var(--ink-primary)',
                }}
              >
                ¡Mentira!
              </motion.button>
            </div>
          )}

          <div
            className="rounded-2xl p-3 border space-y-2"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: isMyTurn
                ? 'var(--accent-gold)'
                : 'var(--border-subtle)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div>
                <span
                  className="text-xs font-bold block"
                  style={{
                    color: isMyTurn ? 'var(--accent-gold)' : 'var(--ink-muted)',
                  }}
                >
                  Tu mesa (4 del mismo color = perdés)
                </span>
                <TableColorCounters cards={myTableCards} />
              </div>
              <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Mano ({game.myHand.length})
              </span>
            </div>

            <div className="hand-scroll flex gap-2 overflow-x-auto pb-1.5 pt-2.5 px-1">
              {game.myHand.map((card) => (
                <div key={card.id} className="shrink-0">
                  <UnoCard
                    card={card}
                    size="md"
                    selected={selectedCard?.id === card.id}
                    disabled={!canOffer || submitting}
                    onClick={canOffer ? () => openGiftModal(card) : undefined}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Modal elegir color (y destinatario si son 3+ jugadores) */}
      <AnimatePresence>
        {selectedCard && canOffer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-3 sm:p-4 safe-bottom"
            style={{ backgroundColor: 'var(--bg-overlay)' }}
            role="dialog"
            aria-modal="true"
            onClick={() => setSelectedCard(null)}
          >
            <motion.div
              initial={{ y: 48, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 28, opacity: 0 }}
              className="w-full max-w-sm rounded-2xl p-5 border space-y-4 shadow-2xl"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-4">
                <UnoCard card={selectedCard} size="sm" />
                <div>
                  <h2 className="text-lg font-extrabold">¿Qué color decís?</h2>
                  <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    Podés decir la verdad o chamuyar otro color.
                  </p>
                </div>
              </div>

              {opponents.length > 1 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold" style={{ color: 'var(--ink-muted)' }}>
                    ¿A quién se la regalás?
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {opponents.map((opp) => (
                      <button
                        key={opp.id}
                        type="button"
                        onClick={() => setTargetId(opp.id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer"
                        style={{
                          backgroundColor:
                            targetId === opp.id
                              ? 'var(--bg-elevated)'
                              : 'var(--bg-table)',
                          borderColor:
                            targetId === opp.id
                              ? 'var(--accent-gold)'
                              : 'var(--border-subtle)',
                        }}
                      >
                        {opp.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                {UNO_COLORS.map((color) => {
                  const isTruth = selectedCard.color === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      disabled={submitting || !targetId}
                      onClick={() => handleConfirmOffer(color)}
                      className="py-3.5 px-3 rounded-xl font-extrabold text-sm border cursor-pointer flex items-center justify-center gap-2"
                      style={{
                        backgroundColor: COLOR_VAR[color],
                        borderColor: isTruth
                          ? 'var(--card-border)'
                          : 'rgba(255,255,255,0.2)',
                        color: 'var(--card-border)',
                      }}
                    >
                      <span>{UNO_COLOR_LABELS[color]}</span>
                      {isTruth && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/35">
                          Verdad
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setSelectedCard(null)}
                className="w-full py-2.5 rounded-xl text-sm border cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                Elegir otra carta
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Overlay de revelación con flip 3D */}
      <AnimatePresence>
        {game.phase === 'reveal' && game.lastReveal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ backgroundColor: 'var(--bg-overlay)' }}
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="w-full max-w-sm rounded-2xl p-6 border text-center space-y-5 shadow-2xl"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: game.lastReveal.responderCorrect
                  ? 'var(--accent-ok)'
                  : 'var(--accent-danger)',
              }}
            >
              <div className="space-y-1">
                <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  {nameOf(game.lastReveal.giverId)} dijo{' '}
                  <strong>{UNO_COLOR_LABELS[game.lastReveal.declaredColor]}</strong> ·{' '}
                  {nameOf(game.lastReveal.targetPlayerId)} eligió{' '}
                  <strong>{game.lastReveal.believed ? 'Te creo' : 'Mentira'}</strong>
                </p>
                <h2
                  className="text-2xl font-black"
                  style={{
                    color: game.lastReveal.responderCorrect
                      ? 'var(--accent-ok)'
                      : 'var(--accent-danger)',
                  }}
                >
                  {game.lastReveal.responderCorrect
                    ? `¡Acertó ${nameOf(game.lastReveal.targetPlayerId)}!`
                    : `¡Falló ${nameOf(game.lastReveal.targetPlayerId)}!`}
                </h2>
              </div>

              <div className="flex justify-center perspective-1000">
                <motion.div
                  initial={{ rotateY: 0 }}
                  animate={{ rotateY: 180 }}
                  transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                  className="relative w-[116px] h-[174px] preserve-3d"
                >
                  <div className="absolute inset-0 backface-hidden">
                    <UnoCard faceDown size="lg" />
                  </div>
                  <div
                    className="absolute inset-0 backface-hidden"
                    style={{ transform: 'rotateY(180deg)' }}
                  >
                    <UnoCard card={game.lastReveal.card} size="lg" />
                  </div>
                </motion.div>
              </div>

              <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
                La carta queda boca arriba en la mesa de{' '}
                <strong style={{ color: 'var(--ink-primary)' }}>
                  {nameOf(game.lastReveal.penaltyReceiverId)}
                </strong>
                .
              </p>

              <button
                type="button"
                onClick={() => void onSendAction({ type: 'continue_after_reveal' })}
                className="w-full py-3 rounded-xl font-bold text-base cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-gold)',
                  color: 'var(--ink-dark)',
                }}
              >
                {game.lastReveal.causedEnd ? 'Ver resultado' : 'Siguiente turno'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showRules && (
          <RulesModal mode="el_regalo" onClose={() => setShowRules(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}
