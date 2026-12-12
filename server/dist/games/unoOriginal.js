import { DEFAULT_UNO_CONFIG, UNO_COLORS, UNO_COLOR_LABELS, } from '@uno-chamuyo/shared';
import { buildUno108Deck, shuffle, sortHandByColorAndValue, } from './deck.js';
function isValidUnoColor(color) {
    return typeof color === 'string' && UNO_COLORS.includes(color);
}
function getPlayerName(state, id) {
    return state.playerNames[id] ?? 'Jugador';
}
function stepPlayer(order, currentId, direction, steps = 1) {
    const idx = order.indexOf(currentId);
    if (idx === -1)
        throw new Error(`Jugador desconocido: ${currentId}`);
    const len = order.length;
    const nextIdx = (((idx + direction * steps) % len) + len) % len;
    return order[nextIdx];
}
export function canPlayUnoCard(state, card) {
    const top = state.discardPile[state.discardPile.length - 1];
    if (!top)
        return false;
    if (state.drawnPlayableCardId !== null && card.id !== state.drawnPlayableCardId) {
        return false;
    }
    if (state.pendingDrawCount > 0) {
        if (state.pendingDrawType === 'draw2') {
            return card.value === 'draw2' || card.value === 'wild4';
        }
        if (state.pendingDrawType === 'wild4') {
            return card.value === 'wild4';
        }
        return false;
    }
    if (card.color === 'wild')
        return true;
    return card.color === state.activeColor || card.value === top.value;
}
function drawCardsFromPile(drawPile, discardPile, count, rng = Math.random) {
    let nextDraw = [...drawPile];
    let nextDiscard = [...discardPile];
    const drawn = [];
    for (let i = 0; i < count; i++) {
        if (nextDraw.length === 0) {
            if (nextDiscard.length <= 1)
                break;
            const top = nextDiscard[nextDiscard.length - 1];
            const rest = nextDiscard.slice(0, -1);
            nextDraw = shuffle(rest, rng);
            nextDiscard = [top];
        }
        const card = nextDraw.shift();
        if (!card)
            break;
        drawn.push(card);
    }
    return { drawn, drawPile: nextDraw, discardPile: nextDiscard };
}
function cardLabel(card) {
    const valueMap = {
        skip: 'Bloqueo',
        reverse: 'Reversa',
        draw2: '+2',
        wild: 'Cambio de color',
        wild4: '+4',
    };
    const v = typeof card.value === 'number' ? String(card.value) : (valueMap[card.value] ?? card.value);
    if (card.color === 'wild')
        return v;
    return `${v} ${UNO_COLOR_LABELS[card.color]}`;
}
function computeAllowedActions(state, viewerId) {
    if (!state.playerOrder.includes(viewerId) || state.phase === 'finished') {
        return [];
    }
    const actions = [];
    const myHand = state.hands[viewerId] ?? [];
    // Botón ¡UNO! habilitado para quien tiene 1 o 2 cartas (si no lo cantó ya)
    if (state.config.unoPenalty) {
        const alreadySafe = state.unoSafePlayerIds.includes(viewerId);
        const canPreCall = state.turnPlayerId === viewerId &&
            myHand.length === 2 &&
            !alreadySafe &&
            myHand.some((c) => canPlayUnoCard(state, c));
        const canRescueSelf = state.unoVulnerablePlayerId === viewerId && myHand.length === 1;
        if (canPreCall || canRescueSelf) {
            actions.push('call_uno');
        }
        if (state.unoVulnerablePlayerId !== null &&
            state.unoVulnerablePlayerId !== viewerId) {
            actions.push('catch_uno');
        }
    }
    if (state.turnPlayerId !== viewerId) {
        return actions;
    }
    const hasPlayable = myHand.some((c) => canPlayUnoCard(state, c));
    if (hasPlayable) {
        actions.push('play_uno_card');
    }
    if (state.drawnPlayableCardId !== null) {
        actions.push('pass_turn');
    }
    else {
        const deckHasCards = state.drawPile.length > 0 || state.discardPile.length > 1;
        if (deckHasCards || state.pendingDrawCount > 0) {
            actions.push('draw_card');
        }
        else {
            actions.push('pass_turn');
        }
    }
    return actions;
}
export const unoOriginalEngine = {
    mode: 'uno_original',
    minPlayers: 2,
    maxPlayers: 8,
    createInitialState(playerIds, playerNames, rng = Math.random, roomConfig) {
        if (playerIds.length < 2 || playerIds.length > 8) {
            throw new Error('UNO Original requiere entre 2 y 8 jugadores.');
        }
        const config = {
            ...DEFAULT_UNO_CONFIG,
            ...(roomConfig?.unoOriginal ?? {}),
        };
        const deck = shuffle(buildUno108Deck(), rng);
        const hands = {};
        let cursor = 0;
        for (const id of playerIds) {
            hands[id] = sortHandByColorAndValue(deck.slice(cursor, cursor + 7));
            cursor += 7;
        }
        const remaining = deck.slice(cursor);
        // Buscamos la primera carta numérica (no comodín ni acción) para abrir la mesa limpia.
        const firstNumericIdx = remaining.findIndex((c) => c.color !== 'wild' && typeof c.value === 'number');
        const starterCard = firstNumericIdx !== -1 ? remaining[firstNumericIdx] : remaining[0];
        const drawPile = remaining.filter((c) => c.id !== starterCard.id);
        const starterIndex = Math.floor(rng() * playerIds.length);
        const turnPlayerId = playerIds[starterIndex];
        const activeColor = starterCard.color === 'wild' ? 'red' : starterCard.color;
        return {
            playerOrder: [...playerIds],
            playerNames: { ...playerNames },
            config,
            hands,
            drawPile,
            discardPile: [starterCard],
            activeColor,
            direction: 1,
            turnPlayerId,
            phase: 'playing',
            pendingDrawCount: 0,
            pendingDrawType: null,
            drawnPlayableCardId: null,
            unoSafePlayerIds: [],
            unoVulnerablePlayerId: null,
            winnerId: null,
            lastEventMessage: `Arranca ${playerNames[turnPlayerId] ?? 'Jugador'}. En mesa: ${cardLabel(starterCard)}.`,
        };
    },
    applyAction(state, playerId, action) {
        if (!state.playerOrder.includes(playerId)) {
            return { ok: false, error: 'No formás parte de esta partida.' };
        }
        if (state.phase === 'finished') {
            return { ok: false, error: 'La partida ya terminó.' };
        }
        switch (action.type) {
            case 'call_uno': {
                if (!state.config.unoPenalty) {
                    return { ok: false, error: 'El botón ¡UNO! está desactivado en esta sala.' };
                }
                const hand = state.hands[playerId] ?? [];
                const isRescuing = state.unoVulnerablePlayerId === playerId && hand.length === 1;
                const isPreCalling = state.turnPlayerId === playerId && hand.length === 2;
                if (!isRescuing && !isPreCalling) {
                    return { ok: false, error: 'Solo podés gritar ¡UNO! al quedarte con 1 carta.' };
                }
                const nextSafe = state.unoSafePlayerIds.includes(playerId)
                    ? state.unoSafePlayerIds
                    : [...state.unoSafePlayerIds, playerId];
                return {
                    ok: true,
                    state: {
                        ...state,
                        unoSafePlayerIds: nextSafe,
                        unoVulnerablePlayerId: state.unoVulnerablePlayerId === playerId
                            ? null
                            : state.unoVulnerablePlayerId,
                        lastEventMessage: `¡${getPlayerName(state, playerId)} gritó UNO!`,
                    },
                };
            }
            case 'catch_uno': {
                if (!state.config.unoPenalty || !state.unoVulnerablePlayerId) {
                    return { ok: false, error: 'Nadie olvidó cantar ¡UNO! en este momento.' };
                }
                if (state.unoVulnerablePlayerId === playerId) {
                    return { ok: false, error: 'No podés acusarte a vos mismo.' };
                }
                const culpritId = state.unoVulnerablePlayerId;
                const drawRes = drawCardsFromPile(state.drawPile, state.discardPile, 2);
                const nextHand = sortHandByColorAndValue([
                    ...(state.hands[culpritId] ?? []),
                    ...drawRes.drawn,
                ]);
                return {
                    ok: true,
                    state: {
                        ...state,
                        hands: { ...state.hands, [culpritId]: nextHand },
                        drawPile: drawRes.drawPile,
                        discardPile: drawRes.discardPile,
                        unoVulnerablePlayerId: null,
                        unoSafePlayerIds: state.unoSafePlayerIds.filter((id) => id !== culpritId),
                        lastEventMessage: `${getPlayerName(state, playerId)} atrapó a ${getPlayerName(state, culpritId)} sin cantar UNO (+${drawRes.drawn.length} cartas).`,
                    },
                };
            }
            case 'play_uno_card': {
                if (state.turnPlayerId !== playerId) {
                    return { ok: false, error: 'No es tu turno.' };
                }
                const hand = state.hands[playerId] ?? [];
                const cardIdx = hand.findIndex((c) => c.id === action.cardId);
                if (cardIdx === -1) {
                    return { ok: false, error: 'Esa carta no está en tu mano.' };
                }
                const card = hand[cardIdx];
                if (!canPlayUnoCard(state, card)) {
                    return { ok: false, error: 'No podés jugar esa carta sobre la mesa actual.' };
                }
                let nextColor;
                if (card.color === 'wild') {
                    if (!isValidUnoColor(action.chosenColor)) {
                        return { ok: false, error: 'Elegí un color para el comodín.' };
                    }
                    nextColor = action.chosenColor;
                }
                else {
                    nextColor = card.color;
                }
                const nextHand = [...hand.slice(0, cardIdx), ...hand.slice(cardIdx + 1)];
                let nextHands = {
                    ...state.hands,
                    [playerId]: nextHand,
                };
                let nextDrawPile = [...state.drawPile];
                let nextDiscardPile = [...state.discardPile, card];
                let nextDirection = state.direction;
                let nextPendingCount = state.pendingDrawCount;
                let nextPendingType = state.pendingDrawType;
                const actorName = getPlayerName(state, playerId);
                // Victoria inmediata si se quedó sin cartas
                if (nextHand.length === 0) {
                    return {
                        ok: true,
                        state: {
                            ...state,
                            hands: nextHands,
                            drawPile: nextDrawPile,
                            discardPile: nextDiscardPile,
                            activeColor: nextColor,
                            drawnPlayableCardId: null,
                            pendingDrawCount: 0,
                            pendingDrawType: null,
                            unoVulnerablePlayerId: null,
                            phase: 'finished',
                            winnerId: playerId,
                            lastEventMessage: `¡${actorName} jugó ${cardLabel(card)} y ganó la partida de UNO!`,
                        },
                    };
                }
                // Control de ¡UNO! (al quedar con 1 carta)
                let nextSafe = state.unoSafePlayerIds.filter((id) => id !== playerId);
                let nextVulnerable = null;
                if (state.config.unoPenalty && nextHand.length === 1) {
                    if (state.unoSafePlayerIds.includes(playerId)) {
                        nextSafe = [...nextSafe, playerId];
                    }
                    else {
                        nextVulnerable = playerId;
                    }
                }
                // Resolución del efecto de la carta y avance de turno
                let nextTurn;
                let eventMessage = `${actorName} jugó ${cardLabel(card)}.`;
                if (card.value === 'reverse') {
                    if (state.playerOrder.length === 2) {
                        nextTurn = playerId;
                        eventMessage = `${actorName} jugó Reversa (en 1v1 repite turno).`;
                    }
                    else {
                        nextDirection = state.direction === 1 ? -1 : 1;
                        nextTurn = stepPlayer(state.playerOrder, playerId, nextDirection, 1);
                        eventMessage = `${actorName} invirtió el sentido del juego.`;
                    }
                }
                else if (card.value === 'skip') {
                    const skippedId = stepPlayer(state.playerOrder, playerId, nextDirection, 1);
                    nextTurn = stepPlayer(state.playerOrder, playerId, nextDirection, 2);
                    eventMessage = `${actorName} bloqueó a ${getPlayerName(state, skippedId)}.`;
                }
                else if (card.value === 'draw2') {
                    if (state.config.stackDrawCards) {
                        nextPendingCount = state.pendingDrawCount + 2;
                        nextPendingType = 'draw2';
                        nextTurn = stepPlayer(state.playerOrder, playerId, nextDirection, 1);
                        eventMessage = `${actorName} tiró +2 (acumulado: +${nextPendingCount}).`;
                    }
                    else {
                        const victimId = stepPlayer(state.playerOrder, playerId, nextDirection, 1);
                        const drawRes = drawCardsFromPile(nextDrawPile, nextDiscardPile, 2);
                        nextDrawPile = drawRes.drawPile;
                        nextDiscardPile = drawRes.discardPile;
                        nextHands = {
                            ...nextHands,
                            [victimId]: sortHandByColorAndValue([
                                ...(nextHands[victimId] ?? []),
                                ...drawRes.drawn,
                            ]),
                        };
                        nextSafe = nextSafe.filter((id) => id !== victimId);
                        nextTurn = stepPlayer(state.playerOrder, playerId, nextDirection, 2);
                        eventMessage = `${actorName} tiró +2: ${getPlayerName(state, victimId)} roba 2 y pierde turno.`;
                    }
                }
                else if (card.value === 'wild4') {
                    if (state.config.stackDrawCards) {
                        nextPendingCount = state.pendingDrawCount + 4;
                        nextPendingType = 'wild4';
                        nextTurn = stepPlayer(state.playerOrder, playerId, nextDirection, 1);
                        eventMessage = `${actorName} tiró +4 y eligió ${UNO_COLOR_LABELS[nextColor]} (acumulado: +${nextPendingCount}).`;
                    }
                    else {
                        const victimId = stepPlayer(state.playerOrder, playerId, nextDirection, 1);
                        const drawRes = drawCardsFromPile(nextDrawPile, nextDiscardPile, 4);
                        nextDrawPile = drawRes.drawPile;
                        nextDiscardPile = drawRes.discardPile;
                        nextHands = {
                            ...nextHands,
                            [victimId]: sortHandByColorAndValue([
                                ...(nextHands[victimId] ?? []),
                                ...drawRes.drawn,
                            ]),
                        };
                        nextSafe = nextSafe.filter((id) => id !== victimId);
                        nextTurn = stepPlayer(state.playerOrder, playerId, nextDirection, 2);
                        eventMessage = `${actorName} tiró +4 (${UNO_COLOR_LABELS[nextColor]}): ${getPlayerName(state, victimId)} roba 4 y pierde turno.`;
                    }
                }
                else if (card.value === 'wild') {
                    nextTurn = stepPlayer(state.playerOrder, playerId, nextDirection, 1);
                    eventMessage = `${actorName} cambió el color a ${UNO_COLOR_LABELS[nextColor]}.`;
                }
                else {
                    nextTurn = stepPlayer(state.playerOrder, playerId, nextDirection, 1);
                }
                return {
                    ok: true,
                    state: {
                        ...state,
                        hands: nextHands,
                        drawPile: nextDrawPile,
                        discardPile: nextDiscardPile,
                        activeColor: nextColor,
                        direction: nextDirection,
                        turnPlayerId: nextTurn,
                        pendingDrawCount: nextPendingCount,
                        pendingDrawType: nextPendingType,
                        drawnPlayableCardId: null,
                        unoSafePlayerIds: nextSafe,
                        unoVulnerablePlayerId: nextVulnerable,
                        lastEventMessage: eventMessage,
                    },
                };
            }
            case 'draw_card': {
                if (state.turnPlayerId !== playerId) {
                    return { ok: false, error: 'No es tu turno.' };
                }
                if (state.drawnPlayableCardId !== null) {
                    return { ok: false, error: 'Ya robaste una carta jugable: jugala o pasá.' };
                }
                const actorName = getPlayerName(state, playerId);
                // Si hay acumulación de +2/+4 pendiente, el jugador levanta todo y pasa turno.
                if (state.pendingDrawCount > 0) {
                    const drawRes = drawCardsFromPile(state.drawPile, state.discardPile, state.pendingDrawCount);
                    const nextHand = sortHandByColorAndValue([
                        ...(state.hands[playerId] ?? []),
                        ...drawRes.drawn,
                    ]);
                    const nextTurn = stepPlayer(state.playerOrder, playerId, state.direction, 1);
                    return {
                        ok: true,
                        state: {
                            ...state,
                            hands: { ...state.hands, [playerId]: nextHand },
                            drawPile: drawRes.drawPile,
                            discardPile: drawRes.discardPile,
                            pendingDrawCount: 0,
                            pendingDrawType: null,
                            turnPlayerId: nextTurn,
                            unoSafePlayerIds: state.unoSafePlayerIds.filter((id) => id !== playerId),
                            unoVulnerablePlayerId: null,
                            lastEventMessage: `${actorName} robó ${drawRes.drawn.length} cartas acumuladas.`,
                        },
                    };
                }
                // Robo normal de 1 carta
                const drawRes = drawCardsFromPile(state.drawPile, state.discardPile, 1);
                if (drawRes.drawn.length === 0) {
                    const nextTurn = stepPlayer(state.playerOrder, playerId, state.direction, 1);
                    return {
                        ok: true,
                        state: {
                            ...state,
                            turnPlayerId: nextTurn,
                            lastEventMessage: `No quedan cartas en el mazo. ${actorName} pasa el turno.`,
                        },
                    };
                }
                const drawnCard = drawRes.drawn[0];
                const nextHand = sortHandByColorAndValue([
                    ...(state.hands[playerId] ?? []),
                    drawnCard,
                ]);
                const nextSafe = state.unoSafePlayerIds.filter((id) => id !== playerId);
                const stateAfterDraw = {
                    ...state,
                    hands: { ...state.hands, [playerId]: nextHand },
                    drawPile: drawRes.drawPile,
                    discardPile: drawRes.discardPile,
                    unoSafePlayerIds: nextSafe,
                    unoVulnerablePlayerId: null,
                };
                const isPlayable = canPlayUnoCard(stateAfterDraw, drawnCard);
                if (isPlayable) {
                    return {
                        ok: true,
                        state: {
                            ...stateAfterDraw,
                            drawnPlayableCardId: drawnCard.id,
                            lastEventMessage: `${actorName} robó 1 carta jugable (puede tirarla o pasar).`,
                        },
                    };
                }
                // No es jugable: si drawUntilPlayable está activo sigue robando; si no, pasa turno.
                if (state.config.drawUntilPlayable) {
                    return {
                        ok: true,
                        state: {
                            ...stateAfterDraw,
                            drawnPlayableCardId: null,
                            lastEventMessage: `${actorName} robó 1 carta y sigue robando hasta poder jugar.`,
                        },
                    };
                }
                const nextTurn = stepPlayer(state.playerOrder, playerId, state.direction, 1);
                return {
                    ok: true,
                    state: {
                        ...stateAfterDraw,
                        turnPlayerId: nextTurn,
                        drawnPlayableCardId: null,
                        lastEventMessage: `${actorName} robó 1 carta y pasó el turno.`,
                    },
                };
            }
            case 'pass_turn': {
                if (state.turnPlayerId !== playerId) {
                    return { ok: false, error: 'No es tu turno.' };
                }
                const canPassBecauseEmptyDeck = state.drawPile.length === 0 &&
                    state.discardPile.length <= 1 &&
                    state.pendingDrawCount === 0;
                if (state.drawnPlayableCardId === null && !canPassBecauseEmptyDeck) {
                    return { ok: false, error: 'Tenés que jugar una carta o robar del mazo.' };
                }
                const nextTurn = stepPlayer(state.playerOrder, playerId, state.direction, 1);
                return {
                    ok: true,
                    state: {
                        ...state,
                        turnPlayerId: nextTurn,
                        drawnPlayableCardId: null,
                        lastEventMessage: `${getPlayerName(state, playerId)} pasó el turno.`,
                    },
                };
            }
        }
    },
    toClientView(state, viewerId) {
        const myHand = (state.hands[viewerId] ?? []).map((c) => ({ ...c }));
        const playableCardIds = state.phase === 'playing' && state.turnPlayerId === viewerId
            ? myHand.filter((c) => canPlayUnoCard(state, c)).map((c) => c.id)
            : [];
        const topDiscard = state.discardPile[state.discardPile.length - 1];
        return {
            mode: 'uno_original',
            phase: state.phase,
            config: { ...state.config },
            myHand,
            playableCardIds,
            turnPlayerId: state.turnPlayerId,
            direction: state.direction,
            topDiscard: { ...topDiscard },
            activeColor: state.activeColor,
            drawPileCount: state.drawPile.length,
            pendingDrawCount: state.pendingDrawCount,
            pendingDrawType: state.pendingDrawType,
            drawnPlayableCardId: state.turnPlayerId === viewerId ? state.drawnPlayableCardId : null,
            unoSafePlayerIds: [...state.unoSafePlayerIds],
            unoVulnerablePlayerId: state.unoVulnerablePlayerId,
            winnerId: state.winnerId,
            allowedActions: computeAllowedActions(state, viewerId),
            lastEventMessage: state.lastEventMessage,
        };
    },
    getCardCounts(state) {
        const counts = {};
        for (const id of state.playerOrder) {
            counts[id] = state.hands[id]?.length ?? 0;
        }
        return counts;
    },
    isFinished(state) {
        return state.phase === 'finished';
    },
};
//# sourceMappingURL=unoOriginal.js.map