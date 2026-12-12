export type GameMode =
  | 'igual_o_mas_alto'
  | 'el_regalo'
  | 'desconfio_ciego'
  | 'uno_original';

export interface GameModeMeta {
  id: GameMode;
  name: string;
  shortDescription: string;
  minPlayers: number;
  maxPlayers: number;
  available: boolean;
}

export interface UnoOriginalConfig {
  stackDrawCards: boolean;
  drawUntilPlayable: boolean;
  unoPenalty: boolean;
}

export interface RoomConfig {
  unoOriginal: UnoOriginalConfig;
}

export const DEFAULT_UNO_CONFIG: UnoOriginalConfig = {
  stackDrawCards: true,
  drawUntilPlayable: false,
  unoPenalty: true,
};

export const GAME_MODES: readonly GameModeMeta[] = [
  {
    id: 'igual_o_mas_alto',
    name: 'Igual o más alto',
    shortDescription: 'Desconfío de a una carta boca abajo con cartas ocultas.',
    minPlayers: 2,
    maxPlayers: 6,
    available: true,
  },
  {
    id: 'el_regalo',
    name: 'El Regalo',
    shortDescription: 'Pasás una carta declarando color. 4 iguales en mesa y perdés.',
    minPlayers: 2,
    maxPlayers: 6,
    available: true,
  },
  {
    id: 'desconfio_ciego',
    name: 'Desconfío Ciego',
    shortDescription: 'Cantá color y número boca abajo siguiendo reglas de UNO.',
    minPlayers: 2,
    maxPlayers: 6,
    available: true,
  },
  {
    id: 'uno_original',
    name: 'UNO Original',
    shortDescription: 'Mazo completo de 108 cartas con reglas configurables.',
    minPlayers: 2,
    maxPlayers: 8,
    available: true,
  },
] as const;
