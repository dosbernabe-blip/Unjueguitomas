import { motion } from 'framer-motion';
import type { ChallengeReveal, PublicPlayer } from '@uno-chamuyo/shared';
import { UnoCard } from './UnoCard';

interface RevealOverlayProps {
  reveal: ChallengeReveal;
  players: PublicPlayer[];
  onContinue: () => void;
}

export function RevealOverlay({
  reveal,
  players,
  onContinue,
}: RevealOverlayProps) {
  const nameOf = (id: string) =>
    players.find((p) => p.id === id)?.name ?? 'Jugador';

  const accusedName = nameOf(reveal.accusedPlayerId);
  const loserName = nameOf(reveal.loserId);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--bg-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="reveal-title"
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.94, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="w-full max-w-sm rounded-2xl p-6 border text-center space-y-5 shadow-2xl overflow-hidden relative"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: reveal.wasBluff
            ? 'var(--accent-danger)'
            : 'var(--accent-ok)',
        }}
      >
        <div className="space-y-1">
          <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
            {accusedName} había cantado{' '}
            <strong style={{ color: 'var(--ink-primary)' }}>
              {reveal.declaredValue}
            </strong>
          </p>
          <motion.h2
            id="reveal-title"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
              delay: 0.34,
              type: 'spring',
              stiffness: 420,
              damping: 20,
            }}
            className="text-2xl font-black tracking-tight"
            style={{
              color: reveal.wasBluff
                ? 'var(--accent-danger)'
                : 'var(--accent-ok)',
            }}
          >
            {reveal.wasBluff ? '¡ERA MENTIRA!' : '¡ERA VERDAD!'}
          </motion.h2>
        </div>

        {/* Flip 3D de la carta boca abajo -> carta revelada */}
        <div className="flex justify-center perspective-1000">
          <motion.div
            initial={{ rotateY: 0, scale: 0.92 }}
            animate={{ rotateY: 180, scale: 1 }}
            transition={{
              duration: 0.55,
              delay: 0.1,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="relative w-[116px] h-[174px] preserve-3d"
          >
            <div className="absolute inset-0 backface-hidden">
              <UnoCard faceDown size="lg" />
            </div>
            <div
              className="absolute inset-0 backface-hidden"
              style={{ transform: 'rotateY(180deg)' }}
            >
              <UnoCard card={reveal.challengedCard} size="lg" />
            </div>
          </motion.div>
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.42 }}
          className="text-sm leading-relaxed"
          style={{ color: 'var(--ink-secondary)' }}
        >
          {reveal.causedWin ? (
            <>
              <strong style={{ color: 'var(--ink-primary)' }}>
                {accusedName}
              </strong>{' '}
              dijo la verdad en su última carta y gana la partida.
            </>
          ) : (
            <>
              <strong style={{ color: 'var(--ink-primary)' }}>
                {loserName}
              </strong>{' '}
              levanta{' '}
              <strong style={{ color: 'var(--accent-gold)' }}>
                {reveal.cardsPickedUp} carta{reveal.cardsPickedUp === 1 ? '' : 's'}
              </strong>{' '}
              del pozo.
            </>
          )}
        </motion.p>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onContinue}
            className="w-full py-3 rounded-xl font-bold text-base cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-gold)',
              color: 'var(--ink-dark)',
            }}
          >
            {reveal.causedWin ? 'Ver resultado' : 'Siguiente ronda'}
          </button>

          {/* Barra de progreso del avance automático (4 segundos) */}
          <div
            className="h-1 w-full rounded-full overflow-hidden"
            style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
          >
            <motion.div
              key={reveal.revealId}
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: 4, ease: 'linear' }}
              style={{
                transformOrigin: 'left',
                backgroundColor: reveal.wasBluff
                  ? 'var(--accent-danger)'
                  : 'var(--accent-ok)',
              }}
              className="h-full w-full"
            />
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
