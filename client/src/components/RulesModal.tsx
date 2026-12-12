import { motion } from 'framer-motion';
import type { GameMode } from '@uno-chamuyo/shared';

interface RulesModalProps {
  mode: GameMode;
  onClose: () => void;
}

const RULES_BY_MODE: Record<
  GameMode,
  { title: string; bullets: { label: string; text: string }[] }
> = {
  igual_o_mas_alto: {
    title: 'Reglas — Igual o más alto',
    bullets: [
      {
        label: 'Cartas ocultas:',
        text: 'quedan boca abajo toda la partida para impedir el conteo exacto.',
      },
      {
        label: 'En tu turno:',
        text: 'tirás 1 carta boca abajo declarando un número igual o más alto al anterior (1 a 9), o apretás "¡Desconfío!".',
      },
      {
        label: 'Desconfío:',
        text: 'se revela solo la última carta. Si mintió, levanta todo el pozo; si dijo la verdad, lo levanta quien desconfió.',
      },
      {
        label: 'Regla del 9:',
        text: 'ante un 9 podés desconfiar, tirar otro 9, o Pasar para quemar el pozo boca abajo y abrir nueva ronda.',
      },
      {
        label: 'Victoria:',
        text: 'gana el primero en quedarse sin cartas (si le desconfían la última, debe ser verdad).',
      },
    ],
  },
  el_regalo: {
    title: 'Reglas — El Regalo',
    bullets: [
      {
        label: 'Regalar:',
        text: 'elegís 1 carta de tu mano, se la pasás boca abajo a un rival y declarás un color (podés mentir o decir la verdad).',
      },
      {
        label: 'Responder:',
        text: 'el rival elige "Te creo" o "¡Mentira!".',
      },
      {
        label: 'Resolución:',
        text: 'si acierta, la carta queda boca arriba en tu mesa; si falla, queda boca arriba en la mesa del rival.',
      },
      {
        label: 'Derrota:',
        text: 'pierde el primero en juntar 4 cartas del mismo color en su mesa, o el primero que se quede sin cartas en mano.',
      },
    ],
  },
  desconfio_ciego: {
    title: 'Reglas — Desconfío Ciego',
    bullets: [
      {
        label: 'Jugada válida:',
        text: 'tirás 1 carta boca abajo cantando color y número (0 al 9). Debe coincidir en color o número con lo cantado antes.',
      },
      {
        label: 'Desconfío:',
        text: 'en tu turno podés apretar "¡Desconfío!" y se revisa solo la última carta (deben coincidir color Y número).',
      },
      {
        label: 'Pozo:',
        text: 'el perdedor del cruce levanta todo el pozo y quien ganó arranca nueva ronda limpia.',
      },
      {
        label: 'Victoria:',
        text: 'gana el primero en quedarse sin cartas (si le desconfían la última, tiene que ser exacta).',
      },
    ],
  },
  uno_original: {
    title: 'Reglas — UNO Original',
    bullets: [
      {
        label: 'Mazo completo:',
        text: '108 cartas con números 0–9, Bloqueo, Reversa, +2, Cambio de color y +4.',
      },
      {
        label: 'En tu turno:',
        text: 'jugá una carta del mismo color, mismo símbolo o comodín; si no podés, robá del mazo.',
      },
      {
        label: 'Reversa en 1v1:',
        text: 'con 2 jugadores funciona como Bloqueo (repetís turno).',
      },
      {
        label: '¡UNO!:',
        text: 'si la regla está activa, gritá ¡UNO! cuando quedes con 1 carta o un rival te hace robar +2.',
      },
    ],
  },
};

export function RulesModal({ mode, onClose }: RulesModalProps) {
  const content = RULES_BY_MODE[mode];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'var(--bg-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 36, opacity: 0, scale: 0.97 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 24, opacity: 0, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
        className="w-full max-w-md rounded-2xl p-5 border space-y-4 shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 id="rules-modal-title" className="text-lg font-extrabold">
            {content.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-xs px-2.5 py-1 rounded-lg border cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            Cerrar
          </button>
        </div>

        <ul
          className="space-y-2.5 text-sm leading-relaxed"
          style={{ color: 'var(--ink-secondary)' }}
        >
          {content.bullets.map((b) => (
            <li key={b.label}>
              <strong style={{ color: 'var(--ink-primary)' }}>{b.label}</strong>{' '}
              {b.text}
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-xl font-bold text-sm cursor-pointer"
          style={{
            backgroundColor: 'var(--accent-gold)',
            color: 'var(--ink-dark)',
          }}
        >
          Entendido
        </button>
      </motion.div>
    </motion.div>
  );
}
