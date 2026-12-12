export const DEFAULT_UNO_CONFIG = {
    stackDrawCards: true,
    drawUntilPlayable: false,
    unoPenalty: true,
};
export const GAME_MODES = [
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
];
//# sourceMappingURL=modes.js.map