import type { GameAction, GameClientView, GameMode } from '@uno-chamuyo/shared';
import { desconfioCiegoEngine, type DesconfioCiegoState } from './desconfioCiego.js';
import { elRegaloEngine, type ElRegaloState } from './elRegalo.js';
import type { GameEngine } from './engine.js';
import { igualOMasAltoEngine, type IgualOMasAltoState } from './igualOMasAlto.js';
import { unoOriginalEngine, type UnoOriginalState } from './unoOriginal.js';

export type AnyGameState =
  | IgualOMasAltoState
  | ElRegaloState
  | DesconfioCiegoState
  | UnoOriginalState;

type ErasedEngine = GameEngine<AnyGameState, GameClientView, GameAction>;

const ENGINES: Record<GameMode, ErasedEngine> = {
  igual_o_mas_alto: igualOMasAltoEngine as unknown as ErasedEngine,
  el_regalo: elRegaloEngine as unknown as ErasedEngine,
  desconfio_ciego: desconfioCiegoEngine as unknown as ErasedEngine,
  uno_original: unoOriginalEngine as unknown as ErasedEngine,
};

export function getGameEngine(mode: GameMode): ErasedEngine {
  return ENGINES[mode];
}
