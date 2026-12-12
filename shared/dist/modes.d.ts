export type GameMode = 'igual_o_mas_alto' | 'el_regalo' | 'desconfio_ciego' | 'uno_original';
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
export declare const DEFAULT_UNO_CONFIG: UnoOriginalConfig;
export declare const GAME_MODES: readonly GameModeMeta[];
//# sourceMappingURL=modes.d.ts.map