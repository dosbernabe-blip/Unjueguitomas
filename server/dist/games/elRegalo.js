import { UNO_COLORS, UNO_COLOR_LABELS, } from '@uno-chamuyo/shared';
import { buildNumeric40Deck, shuffle, sortHandByColorAndValue, } from './deck.js';
function isValidUnoColor(color) {
    return UNO_COLORS.includes(color);
}
function getPlayerName(state, id) {
    return state.playerNames[id] ?? 'Jugador';
}
function cardsPerPlayerForRegalo(playerCount) {
    if (playerCount <= 3)
        return 10;
    if (playerCount === 4)
        return 9;
    if (playerCount === 5)
        return 7;
    return 6;
}
function computeAllowedActions(state, viewerId) {
    if (!state.playerOrder.includes(viewerId) || state.phase === 'finished') {
        return [];
    }
    if (state.phase === 'reveal') {
        return ['continue_after_reveal'];
    }
    if (state.turnPlayerId !== viewerId) {
        return [];
    }
    if (state.phase === 'choosing_gift') {
        return ['offer_gift'];
    }
    if (state.phase === 'awaiting_response') {
        return ['respond_gift'];
    }
    return [];
}
export const elRegaloEngine = {
    mode: 'el_regalo',
    minPlayers: 2,
    maxPlayers: 6,
    createInitialState(playerIds, playerNames, rng = Math.random) {
        if (playerIds.length < 2 || playerIds.length > 6) {
            throw new Error('El Regalo requiere entre 2 y 6 jugadores.');
        }
        const deck = shuffle(buildNumeric40Deck(), rng);
        const perPlayer = cardsPerPlayerForRegalo(playerIds.length);
        const hands = {};
        const tableCards = {};
        let cursor = 0;
        for (const id of playerIds) {
            hands[id] = sortHandByColorAndValue(deck.slice(cursor, cursor + perPlayer));
            tableCards[id] = [];
            cursor += perPlayer;
        }
        const hiddenCards = deck.slice(cursor);
        const starterIndex = Math.floor(rng() * playerIds.length);
        const turnPlayerId = playerIds[starterIndex];
        return {
            playerOrder: [...playerIds],
            playerNames: { ...playerNames },
            hands,
            hiddenCards,
            tableCards,
            phase: 'choosing_gift',
            roundNumber: 1,
            turnPlayerId,
            pendingGift: null,
            lastReveal: null,
            revealCounter: 0,
            loserId: null,
            winnerId: null,
            loseReason: null,
            lastEventMessage: `Arranca ${playerNames[turnPlayerId] ?? 'Jugador'}. Elegí una carta para regalar (${hiddenCards.length} ocultas).`,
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
            case 'offer_gift': {
                if (state.phase !== 'choosing_gift') {
                    return { ok: false, error: 'No es momento de ofrecer un regalo.' };
                }
                if (state.turnPlayerId !== playerId) {
                    return { ok: false, error: 'No es tu turno.' };
                }
                if (!isValidUnoColor(action.declaredColor)) {
                    return { ok: false, error: 'Color declarado inválido.' };
                }
                if (action.targetPlayerId === playerId ||
                    !state.playerOrder.includes(action.targetPlayerId)) {
                    return { ok: false, error: 'Elegí un rival válido para el regalo.' };
                }
                const hand = state.hands[playerId] ?? [];
                const cardIdx = hand.findIndex((c) => c.id === action.cardId);
                if (cardIdx === -1) {
                    return { ok: false, error: 'Esa carta no está en tu mano.' };
                }
                const card = hand[cardIdx];
                const nextHand = [...hand.slice(0, cardIdx), ...hand.slice(cardIdx + 1)];
                const giverName = getPlayerName(state, playerId);
                const targetName = getPlayerName(state, action.targetPlayerId);
                const colorName = UNO_COLOR_LABELS[action.declaredColor];
                return {
                    ok: true,
                    state: {
                        ...state,
                        hands: { ...state.hands, [playerId]: nextHand },
                        pendingGift: {
                            card,
                            giverId: playerId,
                            targetPlayerId: action.targetPlayerId,
                            declaredColor: action.declaredColor,
                        },
                        phase: 'awaiting_response',
                        turnPlayerId: action.targetPlayerId,
                        lastReveal: null,
                        lastEventMessage: `${giverName} le regala una carta a ${targetName} y dice: "Es ${colorName}".`,
                    },
                };
            }
            case 'respond_gift': {
                if (state.phase !== 'awaiting_response' || !state.pendingGift) {
                    return { ok: false, error: 'No hay ningún regalo pendiente.' };
                }
                if (state.turnPlayerId !== playerId || state.pendingGift.targetPlayerId !== playerId) {
                    return { ok: false, error: 'No te toca responder este regalo.' };
                }
                const { card, giverId, targetPlayerId, declaredColor } = state.pendingGift;
                const wasTruth = card.color === declaredColor;
                const responderCorrect = action.believes === wasTruth;
                const penaltyReceiverId = responderCorrect ? giverId : targetPlayerId;
                const nextTableCards = { ...state.tableCards };
                const receiverTable = [...(nextTableCards[penaltyReceiverId] ?? []), card];
                nextTableCards[penaltyReceiverId] = receiverTable;
                // Evaluamos condiciones de derrota: 4 del mismo color en mesa o quedarse sin cartas en mano.
                const sameColorCount = receiverTable.filter((c) => c.color === card.color).length;
                let loserId = null;
                let loseReason = null;
                if (sameColorCount >= 4) {
                    loserId = penaltyReceiverId;
                    loseReason = 'four_same_color';
                }
                else if ((state.hands[penaltyReceiverId]?.length ?? 0) === 0) {
                    loserId = penaltyReceiverId;
                    loseReason = 'empty_hand';
                }
                else if ((state.hands[giverId]?.length ?? 0) === 0) {
                    loserId = giverId;
                    loseReason = 'empty_hand';
                }
                const causedEnd = loserId !== null;
                const winnerId = causedEnd && state.playerOrder.length === 2
                    ? state.playerOrder.find((id) => id !== loserId) ?? null
                    : null;
                const nextRevealId = state.revealCounter + 1;
                const reveal = {
                    revealId: nextRevealId,
                    card: { ...card },
                    declaredColor,
                    giverId,
                    targetPlayerId,
                    believed: action.believes,
                    wasTruth,
                    responderCorrect,
                    penaltyReceiverId,
                    causedEnd,
                    loserId,
                    loseReason,
                    nextTurnPlayerId: penaltyReceiverId,
                };
                const receiverName = getPlayerName(state, penaltyReceiverId);
                const realColorName = card.color !== 'wild' ? UNO_COLOR_LABELS[card.color] : 'Comodín';
                let message = responderCorrect
                    ? `¡Acertó ${getPlayerName(state, targetPlayerId)}! Era ${realColorName}. La carta va a la mesa de ${receiverName}.`
                    : `¡Falló ${getPlayerName(state, targetPlayerId)}! Era ${realColorName}. La carta queda en su mesa.`;
                if (causedEnd && loserId) {
                    const loserName = getPlayerName(state, loserId);
                    message =
                        loseReason === 'four_same_color'
                            ? `${loserName} juntó 4 cartas de color ${realColorName} y perdió la partida.`
                            : `${loserName} se quedó sin cartas en mano y perdió la partida.`;
                }
                return {
                    ok: true,
                    state: {
                        ...state,
                        tableCards: nextTableCards,
                        pendingGift: null,
                        phase: 'reveal',
                        revealCounter: nextRevealId,
                        lastReveal: reveal,
                        loserId,
                        winnerId,
                        loseReason,
                        turnPlayerId: penaltyReceiverId,
                        lastEventMessage: message,
                    },
                };
            }
            case 'continue_after_reveal': {
                if (state.phase !== 'reveal' || !state.lastReveal) {
                    return { ok: false, error: 'No hay revelación activa.' };
                }
                if (state.lastReveal.causedEnd) {
                    return {
                        ok: true,
                        state: {
                            ...state,
                            phase: 'finished',
                        },
                    };
                }
                const nextPlayer = state.lastReveal.nextTurnPlayerId;
                return {
                    ok: true,
                    state: {
                        ...state,
                        phase: 'choosing_gift',
                        roundNumber: state.roundNumber + 1,
                        turnPlayerId: nextPlayer,
                        lastReveal: null,
                        lastEventMessage: `Turno de ${getPlayerName(state, nextPlayer)} para ofrecer un regalo.`,
                    },
                };
            }
        }
    },
    toClientView(state, viewerId) {
        const myHand = (state.hands[viewerId] ?? []).map((c) => ({ ...c }));
        const tableCards = {};
        for (const id of state.playerOrder) {
            tableCards[id] = (state.tableCards[id] ?? []).map((c) => ({ ...c }));
        }
        return {
            mode: 'el_regalo',
            phase: state.phase,
            roundNumber: state.roundNumber,
            myHand,
            turnPlayerId: state.turnPlayerId,
            hiddenCardsCount: state.hiddenCards.length,
            tableCards,
            pendingGift: state.pendingGift
                ? {
                    giverId: state.pendingGift.giverId,
                    targetPlayerId: state.pendingGift.targetPlayerId,
                    declaredColor: state.pendingGift.declaredColor,
                }
                : null,
            lastReveal: state.lastReveal
                ? {
                    ...state.lastReveal,
                    card: { ...state.lastReveal.card },
                }
                : null,
            loserId: state.loserId,
            winnerId: state.winnerId,
            loseReason: state.loseReason,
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
    getPendingRevealId(state) {
        return state.phase === 'reveal' ? (state.lastReveal?.revealId ?? null) : null;
    },
    autoAdvanceReveal(state) {
        const first = state.playerOrder[0];
        if (!first)
            return null;
        const res = elRegaloEngine.applyAction(state, first, {
            type: 'continue_after_reveal',
        });
        return res.ok ? res.state : null;
    },
};
//# sourceMappingURL=elRegalo.js.map