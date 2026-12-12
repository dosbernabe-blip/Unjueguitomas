import type { GameMode, RoomConfig } from '@uno-chamuyo/shared';

export type EngineResult<TState> =
  | { ok: true; state: TState }
  | { ok: false; error: string };

export interface GameEngine<TState, TView, TAction> {
  readonly mode: GameMode;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  createInitialState(
    playerIds: string[],
    playerNames: Record<string, string>,
    rng?: () => number,
    config?: RoomConfig,
  ): TState;
  applyAction(
    state: TState,
    playerId: string,
    action: TAction,
  ): EngineResult<TState>;
  toClientView(state: TState, viewerId: string): TView;
  getCardCounts(state: TState): Record<string, number>;
  isFinished(state: TState): boolean;
  getPendingRevealId?(state: TState): number | null;
  autoAdvanceReveal?(state: TState): TState | null;
}
