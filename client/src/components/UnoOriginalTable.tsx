import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  UNO_COLORS,
  UNO_COLOR_LABELS,
  type Card,
  type ClientRoomState,
  type GameAction,
  type UnoColor,
  type UnoOriginalView,
} from '@uno-chamuyo/shared';
import { haptic, soundEngine } from '../utils/sound';
import { CardStack } from './CardStack';
import { RulesModal } from './RulesModal';
import { UnoCard } from './UnoCard';

interface UnoOriginalTableProps {
  room: ClientRoomState;
  game: UnoOriginalView;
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

export function UnoOriginalTable({
  room,
  game,
  error,
  muted,
  onToggleMute,
  onSendAction,
  onRematch,
  onLeaveRoom,
}: UnoOriginalTableProps) {
  const [wildCardPending, setWildCardPending] = useState<Card | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const me = room.players.find((p) => p.id === room.myPlayerId);
  const isHost = Boolean(me?.isHost);
  const opponents = room.players.filter((p) => p.id !== room.myPlayerId);
  const isMyTurn = game.turnPlayerId === room.myPlayerId;

  const canDraw = game.allowedActions.includes('draw_card');
  const canPass = game.allowedActions.includes('pass_turn');
  const canCallUno = game.allowedActions.includes('call_uno');
  const canCatchUno = game.allowedActions.includes('catch_uno');

  const playableSet = new Set(game.playableCardIds);

  const nameOf = (id: string | null) =>
    room.players.find((p) => p.id === id)?.name ?? 'Jugador';

  const prevRef = useRef({
    topId: game.topDiscard.id,
    turnPlayerId: game.turnPlayerId,
    phase: game.phase,
    pendingDraw: game.pendingDrawCount,
  });

  useEffect(() => {
    const prev = prevRef.current;
    if (game.topDiscard.id !== prev.topId) {
      soundEngine.playCard();
    }
    if (game.pendingDrawCount > prev.pendingDraw) {
      soundEngine.playChallenge();
    }
    if (game.phase === 'finished' && prev.phase !== 'finished') {
      if (game.winnerId === room.myPlayerId) {
        soundEngine.playWin();
        haptic(35);
      }
    } else if (
      game.turnPlayerId === room.myPlayerId &&
      prev.turnPlayerId !== room.myPlayerId &&
      game.phase === 'playing'
    ) {
      soundEngine.playYourTurn();
      haptic(10);
    }
    prevRef.current = {
      topId: game.topDiscard.id,
      turnPlayerId: game.turnPlayerId,
      phase: game.phase,
      pendingDraw: game.pendingDrawCount,
    };
  }, [
    game.topDiscard.id,
    game.turnPlayerId,
    game.phase,
    game.winnerId,
    game.pendingDrawCount,
    room.myPlayerId,
  ]);

  const dispatch = async (action: GameAction) => {
    if (submitting) return;
    haptic(12);
    setSubmitting(true);
    try {
      await onSendAction(action);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCardTap = (card: Card) => {
    if (!playableSet.has(card.id) || submitting) return;
    if (card.color === 'wild') {
      haptic(8);
      setWildCardPending(card);
      return;
    }
    void dispatch({ type: 'play_uno_card', cardId: card.id });
  };

  const handleConfirmWild = async (chosenColor: UnoColor) => {
    if (!wildCardPending || submitting) return;
    haptic(14);
    setSubmitting(true);
    try {
      const ok = await onSendAction({
        type: 'play_uno_card',
        cardId: wildCardPending.id,
        chosenColor,
      });
      if (ok) setWildCardPending(null);
    } finally {
      setSubmitting(false);
    }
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
            UNO · {game.direction === 1 ? 'Horario ↻' : 'Antihorario ↺'}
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
          const saidUno =
            opp.cardCount === 1 && game.unoSafePlayerIds.includes(opp.id);
          return (
            <div
              key={opp.id}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl border min-w-[136px]"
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
                    : saidUno
                      ? '¡UNO!'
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
                ? '¡Ganaste el UNO!'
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
            <div className="flex items-center justify-center gap-8 sm:gap-12">
              {/* Mazo de robo clickeable */}
              <button
                type="button"
                disabled={!canDraw || submitting}
                onClick={() => dispatch({ type: 'draw_card' })}
                className="flex flex-col items-center gap-2 cursor-pointer disabled:cursor-default bg-transparent border-0 p-0"
              >
                <CardStack
                  count={game.drawPileCount}
                  size="md"
                  badgeTone="neutral"
                  emptyLabel="Vacío"
                />
                <span
                  className="text-xs font-semibold"
                  style={{
                    color: canDraw ? 'var(--accent-gold)' : 'var(--ink-muted)',
                  }}
                >
                  {game.pendingDrawCount > 0 && isMyTurn
                    ? `Robar +${game.pendingDrawCount}`
                    : 'Mazo'}
                </span>
              </button>

              {/* Carta superior del descarte */}
              <div className="flex flex-col items-center gap-2">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.div
                    key={game.topDiscard.id}
                    initial={{ y: 24, scale: 0.85, opacity: 0, rotate: -8 }}
                    animate={{ y: 0, scale: 1, opacity: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                  >
                    <UnoCard card={game.topDiscard} size="md" />
                  </motion.div>
                </AnimatePresence>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-bold"
                  style={{
                    backgroundColor: 'var(--bg-table)',
                    borderColor: COLOR_VAR[game.activeColor],
                  }}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: COLOR_VAR[game.activeColor] }}
                  />
                  <span>{UNO_COLOR_LABELS[game.activeColor]}</span>
                </div>
              </div>
            </div>

            {game.pendingDrawCount > 0 && (
              <div
                className="px-4 py-2 rounded-xl text-sm font-extrabold border"
                style={{
                  backgroundColor: 'rgba(224, 70, 56, 0.18)',
                  borderColor: 'var(--accent-danger)',
                  color: '#ffd0cb',
                }}
              >
                Castigo acumulado: +{game.pendingDrawCount} cartas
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
            {canDraw && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={submitting}
                onClick={() => dispatch({ type: 'draw_card' })}
                className="flex-1 min-w-[130px] py-3 px-4 rounded-xl font-bold text-sm border cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor:
                    game.pendingDrawCount > 0
                      ? 'var(--accent-danger)'
                      : 'var(--border-strong)',
                  color: 'var(--ink-primary)',
                }}
              >
                {game.pendingDrawCount > 0
                  ? `Robar +${game.pendingDrawCount} cartas`
                  : 'Robar carta'}
              </motion.button>
            )}

            {canPass && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={submitting}
                onClick={() => dispatch({ type: 'pass_turn' })}
                className="flex-1 min-w-[130px] py-3 px-4 rounded-xl font-bold text-sm border cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink-secondary)',
                }}
              >
                Pasar turno
              </motion.button>
            )}

            {canCallUno && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ repeat: Infinity, duration: 1.2 }}
                disabled={submitting}
                onClick={() => dispatch({ type: 'call_uno' })}
                className="py-3 px-5 rounded-xl font-black text-sm cursor-pointer shadow-lg"
                style={{
                  backgroundColor: 'var(--accent-gold)',
                  color: 'var(--ink-dark)',
                }}
              >
                ¡UNO!
              </motion.button>
            )}

            {canCatchUno && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={submitting}
                onClick={() => dispatch({ type: 'catch_uno' })}
                className="py-3 px-4 rounded-xl font-extrabold text-sm cursor-pointer shadow-lg"
                style={{
                  backgroundColor: 'var(--accent-danger)',
                  color: 'var(--ink-primary)',
                }}
              >
                ¡Atrapado {nameOf(game.unoVulnerablePlayerId)}! (+2)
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
                {isMyTurn
                  ? playableSet.size > 0
                    ? 'Tu turno: tocá una carta iluminada para jugarla'
                    : 'Tu turno: robá del mazo'
                  : `Turno de ${nameOf(game.turnPlayerId)}`}
              </span>
              <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Mano ({game.myHand.length})
              </span>
            </div>

            <div className="hand-scroll flex gap-2 overflow-x-auto pb-1.5 pt-3 px-1">
              <AnimatePresence initial={false}>
                {game.myHand.map((card) => {
                  const playable = playableSet.has(card.id);
                  return (
                    <motion.div
                      key={card.id}
                      layout
                      initial={{ opacity: 0, y: 14, scale: 0.88 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -24, scale: 0.82 }}
                      className="shrink-0"
                    >
                      <UnoCard
                        card={card}
                        size="md"
                        dimmed={isMyTurn && !playable}
                        disabled={!playable || submitting}
                        onClick={playable ? () => handleCardTap(card) : undefined}
                      />
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </div>
        </section>
      )}

      {/* Modal elegir color para comodín / +4 */}
      <AnimatePresence>
        {wildCardPending && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-3 sm:p-4 safe-bottom"
            style={{ backgroundColor: 'var(--bg-overlay)' }}
            role="dialog"
            aria-modal="true"
            onClick={() => setWildCardPending(null)}
          >
            <motion.div
              initial={{ y: 44, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              className="w-full max-w-xs rounded-2xl p-5 border space-y-4 shadow-2xl"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-lg font-extrabold text-center">
                Elegí el nuevo color
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                {UNO_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleConfirmWild(color)}
                    className="py-4 rounded-xl font-extrabold text-sm cursor-pointer"
                    style={{
                      backgroundColor: COLOR_VAR[color],
                      color: 'var(--card-border)',
                    }}
                  >
                    {UNO_COLOR_LABELS[color]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setWildCardPending(null)}
                className="w-full py-2 rounded-xl text-sm border cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
              >
                Cancelar
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showRules && (
          <RulesModal mode="uno_original" onClose={() => setShowRules(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}
