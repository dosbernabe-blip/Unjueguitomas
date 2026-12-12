import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  UNO_COLORS,
  UNO_COLOR_LABELS,
  type Card,
  type ClientRoomState,
  type DesconfioCiegoView,
  type GameAction,
  type UnoColor,
} from '@uno-chamuyo/shared';
import { haptic, soundEngine } from '../utils/sound';
import { CardStack } from './CardStack';
import { RulesModal } from './RulesModal';
import { UnoCard } from './UnoCard';

interface DesconfioCiegoTableProps {
  room: ClientRoomState;
  game: DesconfioCiegoView;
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

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export function DesconfioCiegoTable({
  room,
  game,
  error,
  muted,
  onToggleMute,
  onSendAction,
  onRematch,
  onLeaveRoom,
}: DesconfioCiegoTableProps) {
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [pickedColor, setPickedColor] = useState<UnoColor>('red');
  const [submitting, setSubmitting] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const me = room.players.find((p) => p.id === room.myPlayerId);
  const isHost = Boolean(me?.isHost);
  const opponents = room.players.filter((p) => p.id !== room.myPlayerId);
  const isMyTurn = game.turnPlayerId === room.myPlayerId;

  const canPlay = game.allowedActions.includes('play_blind_card');
  const canChallenge = game.allowedActions.includes('challenge');
  const canAcceptWin = game.allowedActions.includes('accept_win');

  const nameOf = (id: string | null) =>
    room.players.find((p) => p.id === id)?.name ?? 'Jugador';

  const prevRef = useRef({
    pileCount: game.pileCount,
    revealId: game.lastReveal?.revealId ?? 0,
    turnPlayerId: game.turnPlayerId,
    phase: game.phase,
  });

  useEffect(() => {
    const prev = prevRef.current;
    if (game.pileCount > prev.pileCount) soundEngine.playCard();
    const revId = game.lastReveal?.revealId ?? 0;
    if (revId > prev.revealId && game.lastReveal) {
      soundEngine.playReveal(game.lastReveal.wasBluff);
      haptic(game.lastReveal.wasBluff ? 28 : 16);
    }
    if (game.phase === 'finished' && prev.phase !== 'finished') {
      if (game.winnerId === room.myPlayerId) soundEngine.playWin();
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
      revealId: revId,
      turnPlayerId: game.turnPlayerId,
      phase: game.phase,
    };
  }, [
    game.pileCount,
    game.lastReveal,
    game.turnPlayerId,
    game.phase,
    game.winnerId,
    room.myPlayerId,
  ]);

  const openPicker = (card: Card) => {
    haptic(8);
    setSelectedCard(card);
    if (game.currentClaim) {
      setPickedColor(game.currentClaim.color);
    } else if (card.color !== 'wild') {
      setPickedColor(card.color);
    } else {
      setPickedColor('red');
    }
  };

  const handleConfirmBlindPlay = async (declaredValue: number) => {
    if (!selectedCard || submitting) return;
    haptic(14);
    setSubmitting(true);
    try {
      const ok = await onSendAction({
        type: 'play_blind_card',
        cardId: selectedCard.id,
        declaredColor: pickedColor,
        declaredValue,
      });
      if (ok) setSelectedCard(null);
    } finally {
      setSubmitting(false);
    }
  };

  const dispatch = async (action: GameAction) => {
    if (submitting) return;
    if (action.type === 'challenge') {
      soundEngine.playChallenge();
      haptic(24);
    }
    setSubmitting(true);
    try {
      await onSendAction(action);
    } finally {
      setSubmitting(false);
    }
  };

  const isDigitValid = (digit: number) => {
    if (!game.currentClaim) return true;
    return (
      pickedColor === game.currentClaim.color ||
      digit === game.currentClaim.value
    );
  };

  return (
    <div className="min-h-dvh flex flex-col justify-between max-w-2xl mx-auto px-3 pt-3 sm:px-5 sm:pt-4 gap-3 safe-bottom">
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
            Desconfío Ciego · R{game.roundNumber}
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

      {/* Rivales */}
      <section aria-label="Rivales" className="flex flex-wrap justify-center gap-2">
        {opponents.map((opp) => {
          const oppTurn =
            game.phase !== 'finished' && game.turnPlayerId === opp.id;
          return (
            <div
              key={opp.id}
              className="flex items-center gap-3 px-3.5 py-2 rounded-xl border min-w-[144px]"
              style={{
                backgroundColor: oppTurn
                  ? 'var(--bg-elevated)'
                  : 'var(--bg-surface)',
                borderColor: oppTurn
                  ? 'var(--accent-gold)'
                  : 'var(--border-subtle)',
              }}
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold truncate">{opp.name}</p>
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {!opp.connected
                    ? 'Reconectando...'
                    : oppTurn
                      ? 'Su turno'
                      : 'Esperando'}
                </p>
              </div>
              <div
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
              </div>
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
          <div className="text-center space-y-4 py-4">
            <p className="text-sm font-semibold" style={{ color: 'var(--accent-gold)' }}>
              Partida terminada
            </p>
            <h1 className="text-3xl font-black">
              {game.winnerId === room.myPlayerId
                ? '¡Ganaste la partida!'
                : `Ganó ${nameOf(game.winnerId)}`}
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
          </div>
        ) : (
          <>
            <div className="flex items-center justify-center gap-8 sm:gap-12 pt-1">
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
                <CardStack
                  count={game.pileCount}
                  size="md"
                  badgeTone="gold"
                  emptyLabel="Pozo vacío"
                  animateTop
                />
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Pozo
                </span>
              </div>
            </div>

            <div className="text-center space-y-1.5 min-h-[64px] flex flex-col justify-center">
              {game.currentClaim ? (
                <motion.div
                  key={`blind-claim-${game.pileCount}`}
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="space-y-1"
                >
                  <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    {nameOf(game.currentClaim.playedBy)} cantó
                  </p>
                  <div
                    className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border"
                    style={{
                      backgroundColor: 'var(--bg-table)',
                      borderColor: COLOR_VAR[game.currentClaim.color],
                    }}
                  >
                    <span
                      className="w-4 h-4 rounded-full"
                      style={{
                        backgroundColor: COLOR_VAR[game.currentClaim.color],
                      }}
                    />
                    <span className="text-2xl font-black">
                      {game.currentClaim.value}{' '}
                      {UNO_COLOR_LABELS[game.currentClaim.color]}
                    </span>
                  </div>
                </motion.div>
              ) : (
                <p className="text-sm font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  Mesa limpia — cantá cualquier color y número (0–9)
                </p>
              )}
            </div>

            {game.phase === 'awaiting_last_card_decision' && (
              <div
                className="w-full max-w-md rounded-xl p-3 text-center text-sm border"
                style={{
                  backgroundColor: 'rgba(224, 70, 56, 0.16)',
                  borderColor: 'var(--accent-danger)',
                }}
              >
                <strong>{nameOf(game.lastCardPendingPlayerId)}</strong> jugó su{' '}
                <strong>última carta</strong>. ¿Desconfiás o aceptás?
              </div>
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

      {game.phase !== 'finished' && (
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {canChallenge && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={submitting}
                onClick={() => dispatch({ type: 'challenge' })}
                className="flex-1 min-w-[140px] py-3.5 px-4 rounded-xl font-extrabold text-sm cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--accent-danger)',
                  color: 'var(--ink-primary)',
                }}
              >
                ¡Desconfío!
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

          <div
            className="rounded-2xl p-3 border space-y-2"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: isMyTurn
                ? 'var(--accent-gold)'
                : 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between px-1">
              <span
                className="text-xs font-bold"
                style={{
                  color: isMyTurn ? 'var(--accent-gold)' : 'var(--ink-muted)',
                }}
              >
                {canPlay
                  ? 'Tu turno: tocá una carta para tirarla boca abajo'
                  : isMyTurn
                    ? 'Tu turno: elegí una acción arriba'
                    : `Turno de ${nameOf(game.turnPlayerId)}`}
              </span>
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
                    disabled={!canPlay || submitting}
                    onClick={canPlay ? () => openPicker(card) : undefined}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Modal elegir color + número válido */}
      <AnimatePresence>
        {selectedCard && canPlay && (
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
                  <h2 className="text-lg font-extrabold">¿Qué cantás?</h2>
                  <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    {game.currentClaim
                      ? `Mismo color (${UNO_COLOR_LABELS[game.currentClaim.color]}) o mismo número (${game.currentClaim.value}).`
                      : 'Elegí cualquier color y número del 0 al 9.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {UNO_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setPickedColor(c)}
                    className="py-2 rounded-xl text-xs font-extrabold border-2 cursor-pointer"
                    style={{
                      backgroundColor: COLOR_VAR[c],
                      borderColor:
                        pickedColor === c
                          ? 'var(--card-border)'
                          : 'transparent',
                      opacity: pickedColor === c ? 1 : 0.55,
                      color: 'var(--card-border)',
                    }}
                  >
                    {UNO_COLOR_LABELS[c]}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-5 gap-2">
                {DIGITS.map((digit) => {
                  const valid = isDigitValid(digit) && !submitting;
                  const isTruth =
                    selectedCard.color === pickedColor &&
                    Number(selectedCard.value) === digit;
                  return (
                    <button
                      key={digit}
                      type="button"
                      disabled={!valid}
                      onClick={() => handleConfirmBlindPlay(digit)}
                      className="py-3 rounded-xl font-extrabold text-lg border cursor-pointer disabled:opacity-20 disabled:cursor-not-allowed"
                      style={{
                        backgroundColor: isTruth
                          ? 'rgba(46, 168, 101, 0.25)'
                          : 'var(--bg-elevated)',
                        borderColor: isTruth
                          ? 'var(--accent-ok)'
                          : 'var(--border-subtle)',
                      }}
                    >
                      {digit}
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
                borderColor: game.lastReveal.wasBluff
                  ? 'var(--accent-danger)'
                  : 'var(--accent-ok)',
              }}
            >
              <div className="space-y-1">
                <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
                  {nameOf(game.lastReveal.accusedPlayerId)} había cantado{' '}
                  <strong style={{ color: 'var(--ink-primary)' }}>
                    {game.lastReveal.declaredValue}{' '}
                    {UNO_COLOR_LABELS[game.lastReveal.declaredColor]}
                  </strong>
                </p>
                <h2
                  className="text-2xl font-black"
                  style={{
                    color: game.lastReveal.wasBluff
                      ? 'var(--accent-danger)'
                      : 'var(--accent-ok)',
                  }}
                >
                  {game.lastReveal.wasBluff ? '¡ERA MENTIRA!' : '¡ERA VERDAD!'}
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
                    <UnoCard card={game.lastReveal.challengedCard} size="lg" />
                  </div>
                </motion.div>
              </div>

              <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
                {game.lastReveal.causedWin ? (
                  <>
                    <strong>{nameOf(game.lastReveal.accusedPlayerId)}</strong>{' '}
                    dijo la verdad en su última carta y ganó.
                  </>
                ) : (
                  <>
                    <strong>{nameOf(game.lastReveal.loserId)}</strong> levanta{' '}
                    <strong style={{ color: 'var(--accent-gold)' }}>
                      {game.lastReveal.cardsPickedUp} carta(s)
                    </strong>
                    .
                  </>
                )}
              </p>

              <button
                type="button"
                onClick={() => dispatch({ type: 'continue_after_reveal' })}
                className="w-full py-3 rounded-xl font-bold text-base cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-gold)',
                  color: 'var(--ink-dark)',
                }}
              >
                {game.lastReveal.causedWin ? 'Ver resultado' : 'Siguiente ronda'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showRules && (
          <RulesModal mode="desconfio_ciego" onClose={() => setShowRules(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}
