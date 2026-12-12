import { buildIgualOMasAltoDealPlan, shuffle, sortHand } from './deck.js';
function getNextPlayerId(playerOrder, currentId) {
    const idx = playerOrder.indexOf(currentId);
    if (idx === -1) {
        throw new Error(`Jugador desconocido en el orden de turnos: ${currentId}`);
    }
    return playerOrder[(idx + 1) % playerOrder.length];
}
function getPlayerName(state, playerId) {
    return state.playerNames[playerId] ?? 'Jugador';
}
function computeAllowedActions(state, viewerId) {
    if (!state.playerOrder.includes(viewerId)) {
        return [];
    }
    if (state.phase === 'finished') {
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
    // phase === 'playing'
    const actions = ['play_card'];
    if (state.pile.length > 0 && state.currentClaim !== null) {
        actions.push('challenge');
        if (state.currentClaim.value === 9) {
            actions.push('pass_on_nine');
        }
    }
    return actions;
}
export const igualOMasAltoEngine = {
    mode: 'igual_o_mas_alto',
    minPlayers: 2,
    maxPlayers: 6,
    createInitialState(playerIds, playerNames, rng = Math.random) {
        if (playerIds.length < 2 || playerIds.length > 6) {
            throw new Error('Igual o más alto requiere entre 2 y 6 jugadores.');
        }
        const plan = buildIgualOMasAltoDealPlan(playerIds.length);
        const shuffled = shuffle(plan.deck, rng);
        const hands = {};
        let cursor = 0;
        for (const playerId of playerIds) {
            const slice = shuffled.slice(cursor, cursor + plan.cardsPerPlayer);
            hands[playerId] = sortHand(slice);
            cursor += plan.cardsPerPlayer;
        }
        const hiddenCards = shuffled.slice(cursor);
        if (hiddenCards.length !== plan.hiddenCount) {
            throw new Error('Inconsistencia al separar las cartas ocultas.');
        }
        const starterIndex = Math.floor(rng() * playerIds.length);
        const turnPlayerId = playerIds[starterIndex];
        return {
            playerOrder: [...playerIds],
            playerNames: { ...playerNames },
            hands,
            hiddenCards,
            pile: [],
            burnedCount: 0,
            phase: 'playing',
            roundNumber: 1,
            turnPlayerId,
            currentClaim: null,
            lastCardPendingPlayerId: null,
            lastReveal: null,
            revealCounter: 0,
            winnerId: null,
            lastEventMessage: `Arranca ${playerNames[turnPlayerId] ?? 'Jugador'}. Tiró el mazo con ${plan.hiddenCount} cartas ocultas.`,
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
            case 'play_card': {
                if (state.phase !== 'playing') {
                    return { ok: false, error: 'No se puede tirar una carta en este momento.' };
                }
                if (state.turnPlayerId !== playerId) {
                    return { ok: false, error: 'No es tu turno.' };
                }
                const { cardId, declaredValue } = action;
                if (!Number.isInteger(declaredValue) || declaredValue < 1 || declaredValue > 9) {
                    return { ok: false, error: 'Tenés que declarar un número entero del 1 al 9.' };
                }
                if (state.currentClaim !== null && declaredValue < state.currentClaim.value) {
                    return {
                        ok: false,
                        error: `Debés declarar ${state.currentClaim.value} o más alto.`,
                    };
                }
                const hand = state.hands[playerId] ?? [];
                const cardIdx = hand.findIndex((c) => c.id === cardId);
                if (cardIdx === -1) {
                    return { ok: false, error: 'Esa carta no está en tu mano.' };
                }
                const playedCard = hand[cardIdx];
                const nextHand = [...hand.slice(0, cardIdx), ...hand.slice(cardIdx + 1)];
                const nextPile = [
                    ...state.pile,
                    { card: playedCard, declaredValue, playedBy: playerId },
                ];
                const nextTurn = getNextPlayerId(state.playerOrder, playerId);
                const actorName = getPlayerName(state, playerId);
                if (nextHand.length === 0) {
                    return {
                        ok: true,
                        state: {
                            ...state,
                            hands: { ...state.hands, [playerId]: nextHand },
                            pile: nextPile,
                            currentClaim: { value: declaredValue, playedBy: playerId },
                            phase: 'awaiting_last_card_decision',
                            lastCardPendingPlayerId: playerId,
                            turnPlayerId: nextTurn,
                            lastReveal: null,
                            lastEventMessage: `${actorName} tiró su ÚLTIMA carta y cantó ${declaredValue}. ¿Desconfiás?`,
                        },
                    };
                }
                return {
                    ok: true,
                    state: {
                        ...state,
                        hands: { ...state.hands, [playerId]: nextHand },
                        pile: nextPile,
                        currentClaim: { value: declaredValue, playedBy: playerId },
                        turnPlayerId: nextTurn,
                        lastReveal: null,
                        lastEventMessage: `${actorName} tiró 1 carta y cantó ${declaredValue}.`,
                    },
                };
            }
            case 'challenge': {
                if (state.phase !== 'playing' &&
                    state.phase !== 'awaiting_last_card_decision') {
                    return { ok: false, error: 'No se puede desconfiar ahora.' };
                }
                if (state.turnPlayerId !== playerId) {
                    return { ok: false, error: 'Solo el jugador del turno actual puede desconfiar.' };
                }
                if (state.pile.length === 0 || state.currentClaim === null) {
                    return { ok: false, error: 'No hay cartas en el pozo para desconfiar.' };
                }
                const topEntry = state.pile[state.pile.length - 1];
                const accusedPlayerId = topEntry.playedBy;
                const challengerId = playerId;
                const wasBluff = Number(topEntry.card.value) !== topEntry.declaredValue;
                const pileCards = state.pile.map((e) => e.card);
                const nextHands = { ...state.hands };
                let loserId;
                let nextTurnPlayerId;
                let causedWin = false;
                let winnerId = null;
                let eventMessage;
                const accusedName = getPlayerName(state, accusedPlayerId);
                const challengerName = getPlayerName(state, challengerId);
                if (wasBluff) {
                    nextHands[accusedPlayerId] = sortHand([
                        ...(nextHands[accusedPlayerId] ?? []),
                        ...pileCards,
                    ]);
                    loserId = accusedPlayerId;
                    nextTurnPlayerId = challengerId;
                    eventMessage = `¡ERA MENTIRA! ${accusedName} cantó ${topEntry.declaredValue} pero era ${topEntry.card.value}. Levanta ${pileCards.length} carta(s).`;
                }
                else {
                    nextHands[challengerId] = sortHand([
                        ...(nextHands[challengerId] ?? []),
                        ...pileCards,
                    ]);
                    loserId = challengerId;
                    nextTurnPlayerId = accusedPlayerId;
                    if (state.phase === 'awaiting_last_card_decision' &&
                        state.lastCardPendingPlayerId === accusedPlayerId) {
                        causedWin = true;
                        winnerId = accusedPlayerId;
                        eventMessage = `¡ERA VERDAD! ${accusedName} dijo la verdad con su última carta (${topEntry.card.value}) y GANÓ la partida.`;
                    }
                    else {
                        eventMessage = `¡ERA VERDAD! Era un ${topEntry.card.value}. ${challengerName} levanta ${pileCards.length} carta(s).`;
                    }
                }
                const nextRevealId = state.revealCounter + 1;
                const reveal = {
                    revealId: nextRevealId,
                    challengedCard: { ...topEntry.card },
                    declaredValue: topEntry.declaredValue,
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
            case 'pass_on_nine': {
                if (state.phase !== 'playing') {
                    return { ok: false, error: 'No se puede pasar en esta fase.' };
                }
                if (state.turnPlayerId !== playerId) {
                    return { ok: false, error: 'No es tu turno.' };
                }
                if (state.currentClaim === null || state.currentClaim.value !== 9 || state.pile.length === 0) {
                    return { ok: false, error: 'Solo podés pasar cuando la última jugada declarada es un 9.' };
                }
                const burnedNow = state.pile.length;
                const actorName = getPlayerName(state, playerId);
                return {
                    ok: true,
                    state: {
                        ...state,
                        pile: [],
                        burnedCount: state.burnedCount + burnedNow,
                        currentClaim: null,
                        roundNumber: state.roundNumber + 1,
                        turnPlayerId: playerId,
                        lastReveal: null,
                        lastEventMessage: `${actorName} pasó ante el 9. Se quemaron ${burnedNow} carta(s) boca abajo. Nueva ronda.`,
                    },
                };
            }
            case 'accept_win': {
                if (state.phase !== 'awaiting_last_card_decision') {
                    return { ok: false, error: 'No hay ninguna última carta pendiente.' };
                }
                if (state.turnPlayerId !== playerId) {
                    return { ok: false, error: 'No te toca decidir esta jugada.' };
                }
                if (!state.lastCardPendingPlayerId) {
                    return { ok: false, error: 'Estado inválido de última carta.' };
                }
                const winnerId = state.lastCardPendingPlayerId;
                const winnerName = getPlayerName(state, winnerId);
                const actorName = getPlayerName(state, playerId);
                return {
                    ok: true,
                    state: {
                        ...state,
                        phase: 'finished',
                        winnerId,
                        lastCardPendingPlayerId: null,
                        lastEventMessage: `${actorName} no desconfió. ¡${winnerName} ganó la partida!`,
                    },
                };
            }
            case 'continue_after_reveal': {
                if (state.phase !== 'reveal' || !state.lastReveal) {
                    return { ok: false, error: 'No hay una revelación activa.' };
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
                const starterName = getPlayerName(state, nextStarter);
                return {
                    ok: true,
                    state: {
                        ...state,
                        phase: 'playing',
                        roundNumber: state.roundNumber + 1,
                        turnPlayerId: nextStarter,
                        lastReveal: null,
                        lastEventMessage: `Nueva ronda #${state.roundNumber + 1}. Arranca ${starterName}.`,
                    },
                };
            }
        }
    },
    toClientView(state, viewerId) {
        const myHand = (state.hands[viewerId] ?? []).map((card) => ({ ...card }));
        return {
            mode: 'igual_o_mas_alto',
            phase: state.phase,
            roundNumber: state.roundNumber,
            myHand,
            turnPlayerId: state.turnPlayerId,
            hiddenCardsCount: state.hiddenCards.length,
            pileCount: state.pile.length,
            burnedCount: state.burnedCount,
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
        const res = igualOMasAltoEngine.applyAction(state, first, {
            type: 'continue_after_reveal',
        });
        return res.ok ? res.state : null;
    },
};
//# sourceMappingURL=igualOMasAlto.js.map