import type { Card, CardColor, CardValue } from '@uno-chamuyo/shared';

interface UnoCardProps {
  card?: Card;
  faceDown?: boolean;
  size?: 'sm' | 'md' | 'lg';
  selected?: boolean;
  dimmed?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

const COLOR_VAR: Record<CardColor, string> = {
  red: 'var(--card-red)',
  blue: 'var(--card-blue)',
  green: 'var(--card-green)',
  yellow: 'var(--card-yellow)',
  wild: 'var(--card-back)',
};

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-12 h-[72px] text-xl rounded-lg border-2',
  md: 'w-[70px] h-[106px] sm:w-[78px] sm:h-[118px] text-[30px] rounded-xl border-[3px]',
  lg: 'w-[116px] h-[174px] text-5xl rounded-2xl border-4',
};

const CORNER_SIZE: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'text-[9px] top-1 left-1',
  md: 'text-[11px] top-1.5 left-1.5',
  lg: 'text-sm top-2 left-2.5',
};

const CORNER_BOTTOM_SIZE: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'text-[9px] bottom-1 right-1',
  md: 'text-[11px] bottom-1.5 right-1.5',
  lg: 'text-sm bottom-2 right-2.5',
};

function getCornerLabel(value: CardValue): string {
  switch (value) {
    case 'skip':
      return '⊘';
    case 'reverse':
      return '⇄';
    case 'draw2':
      return '+2';
    case 'wild':
      return 'W';
    case 'wild4':
      return '+4';
    default:
      return String(value);
  }
}

function CenterSymbol({ value, size }: { value: CardValue; size: 'sm' | 'md' | 'lg' }) {
  if (value === 'wild') {
    const dim = size === 'lg' ? 'w-14 h-14' : size === 'md' ? 'w-9 h-9' : 'w-6 h-6';
    return (
      <div
        className={`${dim} rounded-full grid grid-cols-2 overflow-hidden border-2 rotate-12 shadow`}
        style={{ borderColor: 'var(--card-border)' }}
        aria-hidden="true"
      >
        <div style={{ backgroundColor: 'var(--card-red)' }} />
        <div style={{ backgroundColor: 'var(--card-blue)' }} />
        <div style={{ backgroundColor: 'var(--card-yellow)' }} />
        <div style={{ backgroundColor: 'var(--card-green)' }} />
      </div>
    );
  }

  if (value === 'wild4') {
    return (
      <div className="flex flex-col items-center justify-center rotate-20">
        <span className="font-black leading-none drop-shadow-[0_2px_3px_rgba(0,0,0,0.6)]">
          +4
        </span>
        <div className="flex gap-0.5 mt-1" aria-hidden="true">
          <span className="w-2 h-2 rounded-xs" style={{ backgroundColor: 'var(--card-red)' }} />
          <span className="w-2 h-2 rounded-xs" style={{ backgroundColor: 'var(--card-blue)' }} />
          <span className="w-2 h-2 rounded-xs" style={{ backgroundColor: 'var(--card-green)' }} />
          <span className="w-2 h-2 rounded-xs" style={{ backgroundColor: 'var(--card-yellow)' }} />
        </div>
      </div>
    );
  }

  const label = getCornerLabel(value);
  return (
    <span className="rotate-20 font-black leading-none drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)]">
      {label}
    </span>
  );
}

export function UnoCard({
  card,
  faceDown = false,
  size = 'md',
  selected = false,
  dimmed = false,
  disabled = false,
  onClick,
}: UnoCardProps) {
  const sizeCls = SIZE_CLASSES[size];

  if (faceDown || !card) {
    return (
      <div
        className={`${sizeCls} relative flex items-center justify-center select-none shadow-lg shrink-0 overflow-hidden`}
        style={{
          backgroundColor: 'var(--card-back)',
          borderColor: 'var(--card-border)',
          boxShadow:
            'inset 0 0 0 2px rgba(255,255,255,0.06), 0 8px 18px rgba(0,0,0,0.42)',
        }}
        aria-label="Carta boca abajo"
      >
        <div
          className="w-[78%] h-[62%] rounded-full -rotate-20 flex items-center justify-center border-2 shadow-inner"
          style={{
            backgroundColor: 'var(--card-red)',
            borderColor: 'var(--accent-gold)',
          }}
        >
          <span
            className="font-black tracking-tight rotate-6 drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)]"
            style={{
              color: 'var(--accent-gold)',
              fontSize:
                size === 'lg' ? '1.35rem' : size === 'md' ? '0.85rem' : '0.62rem',
            }}
          >
            UNO
          </span>
        </div>
      </div>
    );
  }

  const bg = COLOR_VAR[card.color];
  const corner = getCornerLabel(card.value);
  const sharedStyle = {
    backgroundColor: bg,
    borderColor: selected ? 'var(--accent-gold)' : 'var(--card-border)',
    color: 'var(--card-border)',
    opacity: dimmed ? 0.42 : 1,
    transform: selected ? 'translateY(-12px)' : undefined,
    boxShadow: selected
      ? '0 0 0 3px var(--accent-gold), 0 14px 28px rgba(0,0,0,0.55)'
      : 'inset 0 1px 0 rgba(255,255,255,0.28), 0 8px 18px rgba(0,0,0,0.4)',
  };

  const innerFace = (
    <>
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(135deg, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0) 48%, rgba(0,0,0,0.12) 100%)',
        }}
      />

      <span
        className={`absolute font-black leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)] ${CORNER_SIZE[size]}`}
      >
        {corner}
      </span>

      <div
        className="w-[80%] h-[62%] rounded-full -rotate-20 flex items-center justify-center border"
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.17)',
          borderColor: 'rgba(255, 255, 255, 0.3)',
        }}
      >
        <CenterSymbol value={card.value} size={size} />
      </div>

      <span
        className={`absolute font-black leading-none rotate-180 drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)] ${CORNER_BOTTOM_SIZE[size]}`}
      >
        {corner}
      </span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={`${sizeCls} uno-card-btn cursor-pointer disabled:cursor-not-allowed relative flex items-center justify-center select-none font-black shrink-0 overflow-hidden`}
        style={sharedStyle}
        aria-label={`Carta ${corner}`}
      >
        {innerFace}
      </button>
    );
  }

  return (
    <div
      className={`${sizeCls} relative flex items-center justify-center select-none font-black shrink-0 overflow-hidden`}
      style={sharedStyle}
      aria-label={`Carta ${corner}`}
    >
      {innerFace}
    </div>
  );
}
