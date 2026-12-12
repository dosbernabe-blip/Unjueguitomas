import { AnimatePresence, motion } from 'framer-motion';
import { UnoCard } from './UnoCard';

interface CardStackProps {
  count: number;
  size: 'sm' | 'md';
  badgeTone: 'neutral' | 'gold';
  emptyLabel?: string;
  animateTop?: boolean;
}

const LAYER_ROTATIONS = [-7, 5, -3, 2, 0] as const;

export function CardStack({
  count,
  size,
  badgeTone,
  emptyLabel = 'Pozo vacío',
  animateTop = false,
}: CardStackProps) {
  const visibleLayers = Math.min(count, 4);

  if (count === 0) {
    return (
      <div
        className={`${
          size === 'sm'
            ? 'w-12 h-[72px] rounded-lg'
            : 'w-[70px] h-[106px] sm:w-[78px] sm:h-[118px] rounded-xl'
        } border-2 border-dashed flex items-center justify-center text-xs text-center px-2`}
        style={{
          borderColor: 'var(--border-subtle)',
          color: 'var(--ink-muted)',
        }}
      >
        {emptyLabel}
      </div>
    );
  }

  const topRotation = LAYER_ROTATIONS[count % LAYER_ROTATIONS.length] ?? 0;

  return (
    <div className="relative flex items-center justify-center">
      {/* Cartas apiladas por debajo */}
      {Array.from({ length: Math.max(0, visibleLayers - 1) }).map((_, idx) => {
        const offset = (visibleLayers - 1 - idx) * 2.5;
        const rot = LAYER_ROTATIONS[idx % LAYER_ROTATIONS.length] ?? 0;
        return (
          <div
            key={idx}
            className="absolute inset-0 pointer-events-none"
            style={{
              transform: `translate(${-offset}px, ${offset}px) rotate(${rot}deg)`,
              opacity: 0.72,
            }}
          >
            <UnoCard faceDown size={size} />
          </div>
        );
      })}

      {/* Carta superior (con entrada animada cuando se tira una carta al pozo) */}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={animateTop ? `top-${count}` : 'static-top'}
          initial={
            animateTop
              ? { y: 42, scale: 0.85, opacity: 0, rotate: topRotation - 10 }
              : false
          }
          animate={{ y: 0, scale: 1, opacity: 1, rotate: animateTop ? topRotation : 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 26 }}
          className="relative z-10"
        >
          <UnoCard faceDown size={size} />
        </motion.div>
      </AnimatePresence>

      {/* Contador */}
      <motion.span
        key={`badge-${count}`}
        initial={{ scale: 0.75 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 450, damping: 22 }}
        className="absolute -top-2.5 -right-2.5 z-20 text-xs font-extrabold px-2 py-0.5 rounded-full shadow"
        style={
          badgeTone === 'gold'
            ? {
                backgroundColor: 'var(--accent-gold)',
                color: 'var(--ink-dark)',
              }
            : {
                backgroundColor: 'var(--bg-table)',
                border: '1px solid var(--border-strong)',
                color: 'var(--ink-primary)',
              }
        }
      >
        {count}
      </motion.span>
    </div>
  );
}
