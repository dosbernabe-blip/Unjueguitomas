export type CardColor = 'red' | 'blue' | 'green' | 'yellow' | 'wild';
export type UnoColor = Exclude<CardColor, 'wild'>;

export type NumberValue = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type ActionValue = 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4';
export type CardValue = NumberValue | ActionValue;

export interface Card {
  id: string;
  color: CardColor;
  value: CardValue;
}

export const UNO_COLORS: readonly UnoColor[] = [
  'red',
  'blue',
  'green',
  'yellow',
] as const;

export const UNO_COLOR_LABELS: Record<UnoColor, string> = {
  red: 'Rojo',
  blue: 'Azul',
  green: 'Verde',
  yellow: 'Amarillo',
};

export function isNumberValue(value: CardValue): value is NumberValue {
  return typeof value === 'number';
}
