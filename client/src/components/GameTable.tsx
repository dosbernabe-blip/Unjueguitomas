import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type {
  Card,
  ClientRoomState,
  GameAction,
  IgualOMasAltoView,
} from '@uno-chamuyo/shared';
import { haptic, soundEngine } from '../utils/sound';
import { CardStack } from './CardStack';
import { ClaimPickerModal } from './ClaimPickerModal';
import { RevealOverlay } from './RevealOverlay';
import { RulesModal } from './RulesModal';
import { UnoCard } from './UnoCard';

interface GameTableProps {
  room: ClientRoomState;
  game: IgualOMasAltoView;
  error: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onSendAction: (action: GameAction) => Promise<boolean>;
  onRematch: () => Promise<boolean>;
  onLeaveRoom: () => Promise<void>;
}

export function GameTable({
  room,
  game,
  error,
  muted,
  onToggleMute,
  onSendAction,
  onRematch,
  onLeaveRoom,
}: GameTableProps) {
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const me = room.players.find((p) => p.id === room.myPlayerId);
  const isHost = Boolean(me?.isHost);
  const opponents = room.players.filter((p) => p.id !== room.myPlayerId);
  const isMyTurn = game.turnPlayerId === room.myPlayerId;

  // Efectos de sonido sutiles disparados por transiciones reales del servidor
  const prevRef = useRef({
    pileCount: game.pileCount,
    burnedCount: game.burnedCount,
    revealId: game.lastReveal?.revealId ?? 0,
    turnPlayerId: game.turnPlayerId,
    phase: game.phase,
  });

  useEffect(() => {
    const prev = prevRef.current;

    if (game.pileCount > prev.pileCount) {
      soundEngine.playCard();
    }

    if (game.burnedCount > prev.burnedCount) {
      soundEngine.playBurn();
      haptic(15);
    }

    const currentRevealId = game.lastReveal?.revealId ?? 0;
    if (currentRevealId > prev.revealId && game.lastReveal) {
      soundEngine.playReveal(game.lastReveal.wasBluff);
      haptic(game.lastReveal.wasBluff ? 28 : 16);
    }

    if (game.phase === 'finished' && prev.phase !== 'finished') {
      if (game.winnerId === room.myPlayerId) {
        soundEngine.playWin();
        haptic(35);
      }
    } else if (
      game.turnPlayerId === room.myPlayerId &&
      prev.turnPlayerId !== room.myPlayerId &&
      (game.phase === 'playing' || game.phase === 'awaiting_last_card_decision')
    ) {
      soundEngine.playYourTurn();
      haptic(10);
    }

    prevRef.current = {
      pileCount: game.pileCount,
      burnedCount: game.burnedCount,
      revealId: currentRevealId,
      turnPlayerId: game.turnPlayerId,
      phase: game.phase,
    };
  }, [
    game.pileCount,
    game.burnedCount,
    game.lastReveal,
    game.turnPlayerId,
    game.phase,
    game.winnerId,
    room.myPlayerId,
  ]);

  const nameOf = (id: string | null) =>
    room.players.find((p) => p.id === id)?.name ?? 'Jugador';

  const canPlayCard = game.allowedActions.includes('play_card');
  const canChallenge = game.allowedActions.includes('challenge');
  const canPassOnNine = game.allowedActions.includes('pass_on_nine');
  const canAcceptWin = game.allowedActions.includes('accept_win');

  const dispatch = async (action: GameAction) => {
    if (submitting) return;
    if (action.type === 'challenge') {
      soundEngine.playChallenge();
      haptic(24);
    } else {
      haptic(10);
    }
    setSubmitting(true);
    try {
      await onSendAction(action);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPlay = async (declaredValue: number) => {
    if (!selectedCard) return;
    setSubmitting(true);
    try {
      const ok = await onSendAction({
        type: 'play_card',
        cardId: selectedCard.id,
        declaredValue,
      });
      if (ok) {
        setSelectedCard(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const winnerName = game.winnerId ? nameOf(game.winnerId) : null;

  return (
    <div className="min-h-dvh flex flex-col justify-between max-w-2xl mx-auto px-3 pt-3 sm:px-5 sm:pt-4 gap-3 safe-bottom">
      {/* Encabezado compacto */}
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
            Ronda {game.roundNumber}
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

      {/* Rivales */}
      <section aria-label="Rivales" className="flex flex-wrap justify-center gap-2">
        {opponents.map((opp) => {
          const oppTurn =
            game.phase !== 'finished' && game.turnPlayerId === opp.id;
          return (
            <motion.div
              key={opp.id}
              layout
              animate={{
                scale: oppTurn ? 1.03 : 1,
              }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="flex items-center gap-3 px-3.5 py-2 rounded-xl border min-w-[144px]"
              style={{
                backgroundColor: oppTurn
                  ? 'var(--bg-elevated)'
                  : 'var(--bg-surface)',
                borderColor: oppTurn
                  ? 'var(--accent-gold)'
                  : 'var(--border-subtle)',
                boxShadow: oppTurn
                  ? '0 0 0 1px rgba(240, 180, 41, 0.35)'
                  : undefined,
              }}
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold truncate">{opp.name}</p>
                <p
                  className="text-xs"
                  style={{
                    color: !opp.connected
                      ? 'var(--accent-danger)'
                      : oppTurn
                        ? 'var(--accent-gold)'
                        : 'var(--ink-muted)',
                  }}
                >
                  {!opp.connected
                    ? 'Reconectando...'
                    : oppTurn
                      ? 'Su turno'
                      : 'Esperando'}
                </p>
              </div>
              <motion.div
                key={`opp-count-${opp.id}-${opp.cardCount}`}
                initial={{ scale: 1.25 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                className="px-2.5 py-1 rounded-lg font-extrabold text-sm"
                style={{
                  backgroundColor: 'var(--bg-table)',
                  color:
                    opp.cardCount <= 1
                      ? 'var(--accent-danger)'
                      : 'var(--ink-primary)',
                }}
              >
                {opp.cardCount}
              </motion.div>
            </motion.div>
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
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            className="text-center space-y-4 py-4"
          >
            <p
              className="text-sm font-semibold"
              style={{ color: 'var(--accent-gold)' }}
            >
              Partida terminada
            </p>
            <h1 className="text-3xl font-black">
              {game.winnerId === room.myPlayerId
                ? '¡Ganaste la partida!'
                : `Ganó ${winnerName}`}
            </h1>
            {game.lastEventMessage && (
              <p
                className="text-sm max-w-xs mx-auto"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {game.lastEventMessage}
              </p>
            )}
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
              {isHost ? (
                <button
                  type="button"
                  onClick={() => {
                    haptic(16);
                    void onRematch();
                  }}
                  className="px-6 py-3 rounded-xl font-bold text-base cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-gold)',
                    color: 'var(--ink-dark)',
                  }}
                >
                  Jugar revancha
                </button>
              ) : (
                <span className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                  Esperando que el host inicie revancha...
                </span>
              )}
            </div>
          </motion.div>
        ) : (
          <>
            {/* Fila del pozo y cartas ocultas */}
            <div className="flex items-center justify-center gap-8 sm:gap-12 pt-1">
              {/* Cartas ocultas */}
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

              {/* Pozo activo */}
              <div className="flex flex-col items-center gap-2">
                <CardStack
                  count={game.pileCount}
                  size="md"
                  badgeTone="gold"
                  emptyLabel="Pozo vacío"
                  animateTop
                />
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Pozo
                  {game.burnedCount > 0 ? ` (${game.burnedCount} quemadas)` : ''}
                </span>
              </div>
            </div>

            {/* Declaración actual */}
            <div className="text-center space-y-1 min-h-[62px] flex flex-col justify-center">
              {game.currentClaim ? (
                <motion.div
                  key={`claim-${game.pileCount}-${game.currentClaim.value}`}
                  initial={{ scale: 0.84, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                >
                  <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    {nameOf(game.currentClaim.playedBy)} cantó
                  </p>
                  <p
                    className="text-5xl font-black leading-none mt-0.5"
                    style={{ color: 'var(--accent-gold)' }}
                  >
                    {game.currentClaim.value}
                  </p>
                </motion.div>
              ) : (
                <p
                  className="text-sm font-semibold"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Mesa limpia — se puede cantar del 1 al 9
                </p>
              )}
            </div>

            {/* Alerta de última carta */}
            <AnimatePresence>
              {game.phase === 'awaiting_last_card_decision' && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="w-full max-w-md rounded-xl p-3 text-center text-sm border"
                  style={{
                    backgroundColor: 'rgba(224, 70, 56, 0.16)',
                    borderColor: 'var(--accent-danger)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  <strong>{nameOf(game.lastCardPendingPlayerId)}</strong> jugó su{' '}
                  <strong>última carta</strong>. Si nadie desconfía, gana la
                  partida.
                </motion.div>
              )}
            </AnimatePresence>

            {/* Evento más reciente */}
            {game.lastEventMessage && (
              <p
                className="text-xs text-center max-w-md"
                style={{ color: 'var(--ink-muted)' }}
              >
                {game.lastEventMessage}
              </p>
            )}
          </>
        )}
      </main>

      {/* Error inline si hubo acción rechazada */}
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

      {/* Barra de acciones contextuales y mano */}
      {game.phase !== 'finished' && (
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {canChallenge && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={submitting}
                onClick={() => dispatch({ type: 'challenge' })}
                className="flex-1 min-w-[140px] py-3.5 px-4 rounded-xl font-extrabold text-sm cursor-pointer disabled:opacity-50 shadow-md"
                style={{
                  backgroundColor: 'var(--accent-danger)',
                  color: 'var(--ink-primary)',
                }}
              >
                ¡Desconfío!
              </motion.button>
            )}

            {canPassOnNine && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={submitting}
                onClick={() => dispatch({ type: 'pass_on_nine' })}
                className="flex-1 min-w-[140px] py-3.5 px-4 rounded-xl font-bold text-sm border cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--accent-gold)',
                  color: 'var(--accent-gold)',
                }}
              >
                Pasar (quemar pozo)
              </motion.button>
            )}

            {canAcceptWin && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={submitting}
                onClick={() => dispatch({ type: 'accept_win' })}
                className="flex-1 min-w-[140px] py-3.5 px-4 rounded-xl font-bold text-sm border cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink-primary)',
                }}
              >
                Aceptar victoria
              </motion.button>
            )}
          </div>

          {/* Mano del jugador */}
          <div
            className="rounded-2xl p-3 border space-y-2"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: isMyTurn
                ? 'var(--accent-gold)'
                : 'var(--border-subtle)',
              boxShadow: isMyTurn
                ? '0 0 0 1px rgba(240, 180, 41, 0.35)'
                : undefined,
            }}
          >
            <div className="flex items-center justify-between px-1">
              <span
                className="text-xs font-bold"
                style={{
                  color: isMyTurn ? 'var(--accent-gold)' : 'var(--ink-muted)',
                }}
              >
                {canPlayCard
                  ? 'Tu turno: tocá una carta para tirarla'
                  : isMyTurn
                    ? 'Tu turno: elegí una acción arriba'
                    : `Turno de ${nameOf(game.turnPlayerId)}`}
              </span>
              <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Tu mano ({game.myHand.length})
              </span>
            </div>

            <div className="hand-scroll flex gap-2 overflow-x-auto pb-1.5 pt-3 px-1">
              {game.myHand.length === 0 ? (
                <p
                  className="text-xs py-6 w-full text-center"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Sin cartas en mano
                </p>
              ) : (
                <AnimatePresence initial={false}>
                  {game.myHand.map((card) => (
                    <motion.div
                      key={card.id}
                      layout
                      initial={{ opacity: 0, y: 18, scale: 0.85 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -28, scale: 0.8 }}
                      transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 26,
                      }}
                      className="shrink-0"
                    >
                      <UnoCard
                        card={card}
                        size="md"
                        selected={selectedCard?.id === card.id}
                        disabled={!canPlayCard || submitting}
                        onClick={
                          canPlayCard
                            ? () => {
                                haptic(8);
                                setSelectedCard(card);
                              }
                            : undefined
                        }
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Modal para declarar valor */}
      <AnimatePresence>
        {selectedCard && canPlayCard && (
          <ClaimPickerModal
            card={selectedCard}
            minClaim={game.currentClaim?.value ?? 1}
            submitting={submitting}
            onConfirm={handleConfirmPlay}
            onCancel={() => setSelectedCard(null)}
          />
        )}
      </AnimatePresence>

      {/* Overlay de revelación de Desconfío con flip 3D */}
      <AnimatePresence>
        {game.phase === 'reveal' && game.lastReveal && (
          <RevealOverlay
            reveal={game.lastReveal}
            players={room.players}
            onContinue={() => dispatch({ type: 'continue_after_reveal' })}
          />
        )}
      </AnimatePresence>

      {/* Modal de reglas rápidas */}
      <AnimatePresence>
        {showRules && (
          <RulesModal
            mode="igual_o_mas_alto"
            onClose={() => setShowRules(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
