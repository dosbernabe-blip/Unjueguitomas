import { UNO_COLORS, UNO_COLOR_LABELS, } from '@uno-chamuyo/shared';
import { buildNumeric40Deck, shuffle, sortHandByColorAndValue, } from './deck.js';
function isValidUnoColor(color) {
    return UNO_COLORS.includes(color);
}
function getNextPlayerId(playerOrder, currentId) {
    const idx = playerOrder.indexOf(currentId);
    if (idx === -1)
        throw new Error(`Jugador desconocido: ${currentId}`);
    return playerOrder[(idx + 1) % playerOrder.length];
}
function getPlayerName(state, id) {
    return state.playerNames[id] ?? 'Jugador';
}
function cardsPerPlayerForBlind(playerCount) {
    if (playerCount === 2)
        return 10;
    if (playerCount === 3)
        return 9;
    if (playerCount === 4)
        return 8;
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
    if (state.phase === 'awaiting_last_card_decision') {
        return ['challenge', 'accept_win'];
    }
    const actions = ['play_blind_card'];
    if (state.pile.length > 0 && state.currentClaim !== null) {
        actions.push('challenge');
    }
    return actions;
}
export const desconfioCiegoEngine = {
    mode: 'desconfio_ciego',
    minPlayers: 2,
    maxPlayers: 6,
    createInitialState(playerIds, playerNames, rng = Math.random) {
        if (playerIds.length < 2 || playerIds.length > 6) {
            throw new Error('Desconfío Ciego requiere entre 2 y 6 jugadores.');
        }
        const deck = shuffle(buildNumeric40Deck(), rng);
        const perPlayer = cardsPerPlayerForBlind(playerIds.length);
        const hands = {};
        let cursor = 0;
        for (const id of playerIds) {
            hands[id] = sortHandByColorAndValue(deck.slice(cursor, cursor + perPlayer));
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
            pile: [],
            phase: 'playing',
            roundNumber: 1,
            turnPlayerId,
            currentClaim: null,
            lastCardPendingPlayerId: null,
            lastReveal: null,
            revealCounter: 0,
            winnerId: null,
            lastEventMessage: `Arranca ${playerNames[turnPlayerId] ?? 'Jugador'}. Cantá color y número (${hiddenCards.length} cartas ocultas).`,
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
            case 'play_blind_card': {
                if (state.phase !== 'playing') {
                    return { ok: false, error: 'No se puede jugar una carta en este momento.' };
                }
                if (state.turnPlayerId !== playerId) {
                    return { ok: false, error: 'No es tu turno.' };
                }
                if (!isValidUnoColor(action.declaredColor)) {
                    return { ok: false, error: 'Color declarado inválido.' };
                }
                if (!Number.isInteger(action.declaredValue) ||
                    action.declaredValue < 0 ||
                    action.declaredValue > 9) {
                    return { ok: false, error: 'El número declarado debe ser del 0 al 9.' };
                }
                if (state.currentClaim !== null) {
                    const matchesColor = action.declaredColor === state.currentClaim.color;
                    const matchesValue = action.declaredValue === state.currentClaim.value;
                    if (!matchesColor && !matchesValue) {
                        return {
                            ok: false,
                            error: `Debés coincidir en color (${UNO_COLOR_LABELS[state.currentClaim.color]}) o en número (${state.currentClaim.value}).`,
                        };
                    }
                }
                const hand = state.hands[playerId] ?? [];
                const cardIdx = hand.findIndex((c) => c.id === action.cardId);
                if (cardIdx === -1) {
                    return { ok: false, error: 'Esa carta no está en tu mano.' };
                }
                const playedCard = hand[cardIdx];
                const nextHand = [...hand.slice(0, cardIdx), ...hand.slice(cardIdx + 1)];
                const nextPile = [
                    ...state.pile,
                    {
                        card: playedCard,
                        declaredColor: action.declaredColor,
                        declaredValue: action.declaredValue,
                        playedBy: playerId,
                    },
                ];
                const nextTurn = getNextPlayerId(state.playerOrder, playerId);
                const actorName = getPlayerName(state, playerId);
                const claimLabel = `${action.declaredValue} ${UNO_COLOR_LABELS[action.declaredColor]}`;
                if (nextHand.length === 0) {
                    return {
                        ok: true,
                        state: {
                            ...state,
                            hands: { ...state.hands, [playerId]: nextHand },
                            pile: nextPile,
                            currentClaim: {
                                color: action.declaredColor,
                                value: action.declaredValue,
                                playedBy: playerId,
                            },
                            phase: 'awaiting_last_card_decision',
                            lastCardPendingPlayerId: playerId,
                            turnPlayerId: nextTurn,
                            lastReveal: null,
                            lastEventMessage: `${actorName} tiró su ÚLTIMA carta y cantó ${claimLabel}. ¿Desconfiás?`,
                        },
                    };
                }
                return {
                    ok: true,
                    state: {
                        ...state,
                        hands: { ...state.hands, [playerId]: nextHand },
                        pile: nextPile,
                        currentClaim: {
                            color: action.declaredColor,
                            value: action.declaredValue,
                            playedBy: playerId,
                        },
                        turnPlayerId: nextTurn,
                        lastReveal: null,
                        lastEventMessage: `${actorName} tiró 1 carta y cantó ${claimLabel}.`,
                    },
                };
            }
            case 'challenge': {
                if (state.phase !== 'playing' &&
                    state.phase !== 'awaiting_last_card_decision') {
                    return { ok: false, error: 'No se puede desconfiar ahora.' };
                }
                if (state.turnPlayerId !== playerId) {
                    return { ok: false, error: 'Solo el jugador activo puede desconfiar.' };
                }
                if (state.pile.length === 0 || state.currentClaim === null) {
                    return { ok: false, error: 'No hay cartas en el pozo.' };
                }
                const top = state.pile[state.pile.length - 1];
                const accusedPlayerId = top.playedBy;
                const challengerId = playerId;
                const wasBluff = top.card.color !== top.declaredColor ||
                    Number(top.card.value) !== top.declaredValue;
                const pileCards = state.pile.map((e) => e.card);
                const nextHands = { ...state.hands };
                let loserId;
                let nextTurnPlayerId;
                let causedWin = false;
                let winnerId = null;
                const accusedName = getPlayerName(state, accusedPlayerId);
                const challengerName = getPlayerName(state, challengerId);
                const realColor = top.card.color !== 'wild' ? UNO_COLOR_LABELS[top.card.color] : 'Comodín';
                let eventMessage;
                if (wasBluff) {
                    nextHands[accusedPlayerId] = sortHandByColorAndValue([
                        ...(nextHands[accusedPlayerId] ?? []),
                        ...pileCards,
                    ]);
                    loserId = accusedPlayerId;
                    nextTurnPlayerId = challengerId;
                    eventMessage = `¡ERA MENTIRA! Era un ${top.card.value} ${realColor}. ${accusedName} levanta ${pileCards.length} carta(s).`;
                }
                else {
                    nextHands[challengerId] = sortHandByColorAndValue([
                        ...(nextHands[challengerId] ?? []),
                        ...pileCards,
                    ]);
                    loserId = challengerId;
                    nextTurnPlayerId = accusedPlayerId;
                    if (state.phase === 'awaiting_last_card_decision' &&
                        state.lastCardPendingPlayerId === accusedPlayerId) {
                        causedWin = true;
                        winnerId = accusedPlayerId;
                        eventMessage = `¡ERA VERDAD! ${accusedName} ganó la partida con un ${top.card.value} ${realColor}.`;
                    }
                    else {
                        eventMessage = `¡ERA VERDAD! Era un ${top.card.value} ${realColor}. ${challengerName} levanta ${pileCards.length} carta(s).`;
                    }
                }
                const nextRevealId = state.revealCounter + 1;
                const reveal = {
                    revealId: nextRevealId,
                    challengedCard: { ...top.card },
                    declaredColor: top.declaredColor,
                    declaredValue: top.declaredValue,
                    accusedPlayerId,
                    challengerId,
                    wasBluff,
                    loserId,
                    cardsPickedUp: pileCards.length,
                    causedWin,
                    nextTurnPlayerId,
                };
                return {
                    ok: true,
                    state: {
                        ...state,
                        hands: nextHands,
                        pile: [],
                        currentClaim: null,
                        lastCardPendingPlayerId: null,
                        phase: 'reveal',
                        revealCounter: nextRevealId,
                        lastReveal: reveal,
                        turnPlayerId: nextTurnPlayerId,
                        winnerId,
                        lastEventMessage: eventMessage,
                    },
                };
            }
            case 'accept_win': {
                if (state.phase !== 'awaiting_last_card_decision') {
                    return { ok: false, error: 'No hay última carta pendiente.' };
                }
                if (state.turnPlayerId !== playerId || !state.lastCardPendingPlayerId) {
                    return { ok: false, error: 'No te toca decidir esta jugada.' };
                }
                const winnerId = state.lastCardPendingPlayerId;
                return {
                    ok: true,
                    state: {
                        ...state,
                        phase: 'finished',
                        winnerId,
                        lastCardPendingPlayerId: null,
                        lastEventMessage: `${getPlayerName(state, playerId)} aceptó. ¡${getPlayerName(state, winnerId)} ganó la partida!`,
                    },
                };
            }
            case 'continue_after_reveal': {
                if (state.phase !== 'reveal' || !state.lastReveal) {
                    return { ok: false, error: 'No hay revelación activa.' };
                }
                if (state.lastReveal.causedWin && state.winnerId) {
                    return {
                        ok: true,
                        state: {
                            ...state,
                            phase: 'finished',
                        },
                    };
                }
                const nextStarter = state.lastReveal.nextTurnPlayerId;
                return {
                    ok: true,
                    state: {
                        ...state,
                        phase: 'playing',
                        roundNumber: state.roundNumber + 1,
                        turnPlayerId: nextStarter,
                        lastReveal: null,
                        lastEventMessage: `Ronda #${state.roundNumber + 1}. Arranca ${getPlayerName(state, nextStarter)}.`,
                    },
                };
            }
        }
    },
    toClientView(state, viewerId) {
        return {
            mode: 'desconfio_ciego',
            phase: state.phase,
            roundNumber: state.roundNumber,
            myHand: (state.hands[viewerId] ?? []).map((c) => ({ ...c })),
            turnPlayerId: state.turnPlayerId,
            hiddenCardsCount: state.hiddenCards.length,
            pileCount: state.pile.length,
            currentClaim: state.currentClaim ? { ...state.currentClaim } : null,
            lastCardPendingPlayerId: state.lastCardPendingPlayerId,
            lastReveal: state.lastReveal
                ? {
                    ...state.lastReveal,
                    challengedCard: { ...state.lastReveal.challengedCard },
                }
                : null,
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
    getPendingRevealId(state) {
        return state.phase === 'reveal' ? (state.lastReveal?.revealId ?? null) : null;
    },
    autoAdvanceReveal(state) {
        const first = state.playerOrder[0];
        if (!first)
            return null;
        const res = desconfioCiegoEngine.applyAction(state, first, {
            type: 'continue_after_reveal',
        });
        return res.ok ? res.state : null;
    },
};
//# sourceMappingURL=desconfioCiego.js.map