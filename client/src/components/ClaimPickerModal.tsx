import { motion } from 'framer-motion';
import type { Card } from '@uno-chamuyo/shared';
import { haptic } from '../utils/sound';
import { UnoCard } from './UnoCard';

interface ClaimPickerModalProps {
  card: Card;
  minClaim: number;
  submitting: boolean;
  onConfirm: (declaredValue: number) => void;
  onCancel: () => void;
}

const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export function ClaimPickerModal({
  card,
  minClaim,
  submitting,
  onConfirm,
  onCancel,
}: ClaimPickerModalProps) {
  const realValue = Number(card.value);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-3 sm:p-4 safe-bottom"
      style={{ backgroundColor: 'var(--bg-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="claim-picker-title"
      onClick={onCancel}
    >
      <motion.div
        initial={{ y: 56, opacity: 0, scale: 0.96 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 36, opacity: 0, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 400, damping: 32 }}
        className="w-full max-w-sm rounded-2xl p-5 border space-y-4 shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-4">
          <UnoCard card={card} size="sm" />
          <div className="min-w-0">
            <h2 id="claim-picker-title" className="text-lg font-extrabold">
              ¿Qué número cantás?
            </h2>
            <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
              {minClaim > 1
                ? `Declarar ${minClaim} o más alto.`
                : 'Mesa limpia: elegí del 1 al 9.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {NUMBERS.map((num) => {
            const disabled = num < minClaim || submitting;
            const isTruth = num === realValue;
            return (
              <motion.button
                key={num}
                type="button"
                disabled={disabled}
                whileTap={disabled ? undefined : { scale: 0.94 }}
                onClick={() => {
                  haptic(14);
                  onConfirm(num);
                }}
                className="relative py-3.5 rounded-xl font-extrabold text-xl border cursor-pointer disabled:opacity-25 disabled:cursor-not-allowed"
                style={{
                  backgroundColor: isTruth
                    ? 'rgba(46, 168, 101, 0.22)'
                    : 'var(--bg-elevated)',
                  borderColor: isTruth
                    ? 'var(--accent-ok)'
                    : 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              >
                <span>{num}</span>
                {isTruth && !disabled && (
                  <span
                    className="block text-[10px] font-semibold mt-0.5"
                    style={{ color: 'var(--accent-ok)' }}
                  >
                    Verdad
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="w-full py-2.5 rounded-xl text-sm font-semibold border cursor-pointer"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-secondary)',
            backgroundColor: 'transparent',
          }}
        >
          Elegir otra carta
        </button>
      </motion.div>
    </motion.div>
  );
}
