import { UNO_COLORS, } from '@uno-chamuyo/shared';
export function shuffle(items, rng = Math.random) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
    }
    return copy;
}
function makeNumericCards(counts) {
    const cards = [];
    let seq = 1;
    const values = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (const value of values) {
        const qty = counts[value];
        for (let i = 0; i < qty; i++) {
            const color = UNO_COLORS[(seq - 1) % UNO_COLORS.length];
            cards.push({
                id: `c_${String(seq).padStart(2, '0')}`,
                color,
                value,
            });
            seq++;
        }
    }
    return cards;
}
/**
 * Mazo balanceado para "Igual o más alto":
 * - 2 jugadores: 20 cartas (1-3 x3, 4-6 x2, 7-8 x2, 9 x1) -> 8 c/u + 4 ocultas.
 * - 3 jugadores: 24 cartas (+1 copia del 1 al 4) -> 7 c/u + 3 ocultas.
 * - 4 a 6 jugadores: 36 cartas (1-9 x4) -> al menos 4 ocultas y reparto parejo.
 */
export function buildIgualOMasAltoDealPlan(playerCount) {
    if (playerCount < 2 || playerCount > 6) {
        throw new Error('Igual o más alto requiere entre 2 y 6 jugadores.');
    }
    if (playerCount === 2) {
        const deck = makeNumericCards({
            1: 3,
            2: 3,
            3: 3,
            4: 2,
            5: 2,
            6: 2,
            7: 2,
            8: 2,
            9: 1,
        });
        return { deck, cardsPerPlayer: 8, hiddenCount: 4 };
    }
    if (playerCount === 3) {
        const deck = makeNumericCards({
            1: 4,
            2: 4,
            3: 4,
            4: 3,
            5: 2,
            6: 2,
            7: 2,
            8: 2,
            9: 1,
        });
        return { deck, cardsPerPlayer: 7, hiddenCount: 3 };
    }
    const deck = makeNumericCards({
        1: 4,
        2: 4,
        3: 4,
        4: 4,
        5: 4,
        6: 4,
        7: 4,
        8: 4,
        9: 4,
    });
    const minHidden = 4;
    const cardsPerPlayer = Math.floor((deck.length - minHidden) / playerCount);
    const hiddenCount = deck.length - cardsPerPlayer * playerCount;
    return { deck, cardsPerPlayer, hiddenCount };
}
/** Mazo de 40 cartas numéricas (0 al 9 por cada uno de los 4 colores). */
export function buildNumeric40Deck() {
    const cards = [];
    let seq = 1;
    const values = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (const color of UNO_COLORS) {
        for (const value of values) {
            cards.push({
                id: `n_${String(seq).padStart(2, '0')}`,
                color,
                value,
            });
            seq++;
        }
    }
    return cards;
}
/** Mazo oficial completo de UNO de 108 cartas. */
export function buildUno108Deck() {
    const cards = [];
    let seq = 1;
    const nextId = () => `u_${String(seq++).padStart(3, '0')}`;
    const nonZeroNumbers = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const colorActions = [
        'skip',
        'reverse',
        'draw2',
    ];
    for (const color of UNO_COLORS) {
        cards.push({ id: nextId(), color, value: 0 });
        for (const value of nonZeroNumbers) {
            cards.push({ id: nextId(), color, value });
            cards.push({ id: nextId(), color, value });
        }
        for (const action of colorActions) {
            cards.push({ id: nextId(), color, value: action });
            cards.push({ id: nextId(), color, value: action });
        }
    }
    for (let i = 0; i < 4; i++) {
        cards.push({ id: nextId(), color: 'wild', value: 'wild' });
        cards.push({ id: nextId(), color: 'wild', value: 'wild4' });
    }
    return cards;
}
export function sortHand(cards) {
    return [...cards].sort((a, b) => {
        const aNum = typeof a.value === 'number' ? a.value : 99;
        const bNum = typeof b.value === 'number' ? b.value : 99;
        if (aNum !== bNum)
            return aNum - bNum;
        return a.id.localeCompare(b.id);
    });
}
const COLOR_ORDER = {
    red: 0,
    blue: 1,
    green: 2,
    yellow: 3,
    wild: 4,
};
const VALUE_ORDER = {
    skip: 10,
    reverse: 11,
    draw2: 12,
    wild: 13,
    wild4: 14,
};
export function sortHandByColorAndValue(cards) {
    return [...cards].sort((a, b) => {
        const cDiff = COLOR_ORDER[a.color] - COLOR_ORDER[b.color];
        if (cDiff !== 0)
            return cDiff;
        const aVal = typeof a.value === 'number' ? a.value : (VALUE_ORDER[a.value] ?? 99);
        const bVal = typeof b.value === 'number' ? b.value : (VALUE_ORDER[b.value] ?? 99);
        if (aVal !== bVal)
            return aVal - bVal;
        return a.id.localeCompare(b.id);
    });
}
//# sourceMappingURL=deck.js.map