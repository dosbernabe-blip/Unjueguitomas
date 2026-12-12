import { describe, expect, it } from 'vitest';
import { buildIgualOMasAltoDealPlan } from '../games/deck.js';
import {
  igualOMasAltoEngine,
  type IgualOMasAltoState,
} from '../games/igualOMasAlto.js';

function createDeterministicRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeTwoPlayerState(seed = 7): IgualOMasAltoState {
  return igualOMasAltoEngine.createInitialState(
    ['p1', 'p2'],
    { p1: 'Ana', p2: 'Beto' },
    createDeterministicRng(seed),
  );
}

describe('Igual o más alto — mazo y reparto', () => {
  it('arma el mazo exacto de 20 cartas para 2 jugadores (8+8 y 4 ocultas)', () => {
    const plan = buildIgualOMasAltoDealPlan(2);
    expect(plan.deck).toHaveLength(20);
    expect(plan.cardsPerPlayer).toBe(8);
    expect(plan.hiddenCount).toBe(4);

    const counts: Record<number, number> = {};
    for (const card of plan.deck) {
      const val = Number(card.value);
      counts[val] = (counts[val] ?? 0) + 1;
    }

    expect(counts).toEqual({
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

    const uniqueIds = new Set(plan.deck.map((c) => c.id));
    expect(uniqueIds.size).toBe(20);
  });

  it('escala el mazo correctamente para 3 y 4 jugadores', () => {
    const plan3 = buildIgualOMasAltoDealPlan(3);
    expect(plan3.deck).toHaveLength(24);
    expect(plan3.cardsPerPlayer).toBe(7);
    expect(plan3.hiddenCount).toBe(3);

    const plan4 = buildIgualOMasAltoDealPlan(4);
    expect(plan4.deck).toHaveLength(36);
    expect(plan4.cardsPerPlayer).toBe(8);
    expect(plan4.hiddenCount).toBe(4);
  });

  it('reparte 8 cartas a cada jugador y deja 4 ocultas sin solapamiento', () => {
    const state = makeTwoPlayerState();
    expect(state.hands.p1).toHaveLength(8);
    expect(state.hands.p2).toHaveLength(8);
    expect(state.hiddenCards).toHaveLength(4);

    const allIds = [
      ...state.hands.p1!.map((c) => c.id),
      ...state.hands.p2!.map((c) => c.id),
      ...state.hiddenCards.map((c) => c.id),
    ];
    expect(new Set(allIds).size).toBe(20);
  });
});

describe('Igual o más alto — jugadas y validaciones', () => {
  it('rechaza jugar fuera de turno, cartas ajenas o declarar menor al reclamo actual', () => {
    const state = makeTwoPlayerState();
    const active = state.turnPlayerId;
    const other = active === 'p1' ? 'p2' : 'p1';
    const activeCard = state.hands[active]![0]!;
    const otherCard = state.hands[other]![0]!;

    // Fuera de turno
    const outOfTurn = igualOMasAltoEngine.applyAction(state, other, {
      type: 'play_card',
      cardId: otherCard.id,
      declaredValue: 3,
    });
    expect(outOfTurn.ok).toBe(false);

    // Carta ajena
    const stolenCard = igualOMasAltoEngine.applyAction(state, active, {
      type: 'play_card',
      cardId: otherCard.id,
      declaredValue: 3,
    });
    expect(stolenCard.ok).toBe(false);

    // Primera jugada válida: declara 5
    const r1 = igualOMasAltoEngine.applyAction(state, active, {
      type: 'play_card',
      cardId: activeCard.id,
      declaredValue: 5,
    });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;

    // Segundo jugador intenta declarar 4 (menor a 5) -> rechazo
    const lowerClaim = igualOMasAltoEngine.applyAction(r1.state, other, {
      type: 'play_card',
      cardId: otherCard.id,
      declaredValue: 4,
    });
    expect(lowerClaim.ok).toBe(false);

    // Segundo jugador declara 5 (igual) -> válido
    const equalClaim = igualOMasAltoEngine.applyAction(r1.state, other, {
      type: 'play_card',
      cardId: otherCard.id,
      declaredValue: 5,
    });
    expect(equalClaim.ok).toBe(true);
  });
});

describe('Igual o más alto — desconfío, regla del 9 y última carta', () => {
  it('cuando el acusado mintió, levanta todo el pozo y el desafiante arranca nueva ronda', () => {
    const state = makeTwoPlayerState();
    const pA = state.turnPlayerId;
    const pB = pA === 'p1' ? 'p2' : 'p1';

    const cardA = state.hands[pA]![0]!;
    const bluffValue = Number(cardA.value) === 9 ? 8 : Number(cardA.value) + 1;

    const r1 = igualOMasAltoEngine.applyAction(state, pA, {
      type: 'play_card',
      cardId: cardA.id,
      declaredValue: bluffValue,
    });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;

    const r2 = igualOMasAltoEngine.applyAction(r1.state, pB, {
      type: 'challenge',
    });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;

    expect(r2.state.phase).toBe('reveal');
    expect(r2.state.lastReveal?.wasBluff).toBe(true);
    expect(r2.state.lastReveal?.loserId).toBe(pA);
    expect(r2.state.lastReveal?.challengedCard.id).toBe(cardA.id);
    expect(r2.state.hands[pA]).toHaveLength(8);
    expect(r2.state.hands[pB]).toHaveLength(8);
    expect(r2.state.pile).toHaveLength(0);
    expect(r2.state.turnPlayerId).toBe(pB);

    const r3 = igualOMasAltoEngine.applyAction(r2.state, pB, {
      type: 'continue_after_reveal',
    });
    expect(r3.ok).toBe(true);
    if (!r3.ok) return;
    expect(r3.state.phase).toBe('playing');
    expect(r3.state.roundNumber).toBe(2);
    expect(r3.state.turnPlayerId).toBe(pB);
    expect(r3.state.lastReveal).toBeNull();
  });

  it('cuando el acusado dijo la verdad, el desafiante levanta todo el pozo', () => {
    const state = makeTwoPlayerState();
    const pA = state.turnPlayerId;
    const pB = pA === 'p1' ? 'p2' : 'p1';

    const cardA = state.hands[pA]![0]!;
    const truthValue = Number(cardA.value);

    const r1 = igualOMasAltoEngine.applyAction(state, pA, {
      type: 'play_card',
      cardId: cardA.id,
      declaredValue: truthValue,
    });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;

    const r2 = igualOMasAltoEngine.applyAction(r1.state, pB, {
      type: 'challenge',
    });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;

    expect(r2.state.lastReveal?.wasBluff).toBe(false);
    expect(r2.state.lastReveal?.loserId).toBe(pB);
    expect(r2.state.hands[pA]).toHaveLength(7);
    expect(r2.state.hands[pB]).toHaveLength(9);
    expect(r2.state.turnPlayerId).toBe(pA);
  });

  it('regla del 9: pasar quema el pozo boca abajo sin revelar cartas y reinicia la ronda', () => {
    const state = makeTwoPlayerState();
    const pA = state.turnPlayerId;
    const pB = pA === 'p1' ? 'p2' : 'p1';

    const cardA = state.hands[pA]![0]!;
    const r1 = igualOMasAltoEngine.applyAction(state, pA, {
      type: 'play_card',
      cardId: cardA.id,
      declaredValue: 9,
    });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;

    const viewB = igualOMasAltoEngine.toClientView(r1.state, pB);
    expect(viewB.allowedActions).toContain('pass_on_nine');
    expect(viewB.allowedActions).toContain('challenge');
    expect(viewB.allowedActions).toContain('play_card');

    const r2 = igualOMasAltoEngine.applyAction(r1.state, pB, {
      type: 'pass_on_nine',
    });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;

    expect(r2.state.pile).toHaveLength(0);
    expect(r2.state.burnedCount).toBe(1);
    expect(r2.state.currentClaim).toBeNull();
    expect(r2.state.lastReveal).toBeNull();
    expect(r2.state.roundNumber).toBe(2);
    expect(r2.state.turnPlayerId).toBe(pB);
  });

  it('última carta: gana si le desconfían y dijo la verdad; levanta pozo si mintió', () => {
    const base = makeTwoPlayerState();
    // Preparamos un estado controlado donde p1 tiene 1 sola carta (un 7 real).
    const controlled: IgualOMasAltoState = {
      ...base,
      turnPlayerId: 'p1',
      hands: {
        p1: [{ id: 'c_last', color: 'red', value: 7 }],
        p2: [{ id: 'c_p2', color: 'blue', value: 4 }],
      },
      pile: [
        {
          card: { id: 'c_prev', color: 'green', value: 5 },
          declaredValue: 5,
          playedBy: 'p2',
        },
      ],
      currentClaim: { value: 5, playedBy: 'p2' },
    };

    // Caso A: p1 miente en su última carta (canta 8 siendo un 7) y p2 desconfía -> sigue jugando
    const bluffLast = igualOMasAltoEngine.applyAction(controlled, 'p1', {
      type: 'play_card',
      cardId: 'c_last',
      declaredValue: 8,
    });
    expect(bluffLast.ok).toBe(true);
    if (!bluffLast.ok) return;
    expect(bluffLast.state.phase).toBe('awaiting_last_card_decision');

    const caughtBluff = igualOMasAltoEngine.applyAction(bluffLast.state, 'p2', {
      type: 'challenge',
    });
    expect(caughtBluff.ok).toBe(true);
    if (!caughtBluff.ok) return;
    expect(caughtBluff.state.lastReveal?.wasBluff).toBe(true);
    expect(caughtBluff.state.lastReveal?.causedWin).toBe(false);
    expect(caughtBluff.state.winnerId).toBeNull();
    expect(caughtBluff.state.hands.p1).toHaveLength(2);

    // Caso B: p1 dice la verdad en su última carta (canta 7) y p2 desconfía -> p1 gana
    const truthLast = igualOMasAltoEngine.applyAction(controlled, 'p1', {
      type: 'play_card',
      cardId: 'c_last',
      declaredValue: 7,
    });
    expect(truthLast.ok).toBe(true);
    if (!truthLast.ok) return;

    const failedChallenge = igualOMasAltoEngine.applyAction(truthLast.state, 'p2', {
      type: 'challenge',
    });
    expect(failedChallenge.ok).toBe(true);
    if (!failedChallenge.ok) return;
    expect(failedChallenge.state.lastReveal?.wasBluff).toBe(false);
    expect(failedChallenge.state.lastReveal?.causedWin).toBe(true);
    expect(failedChallenge.state.winnerId).toBe('p1');

    const finishRes = igualOMasAltoEngine.applyAction(failedChallenge.state, 'p1', {
      type: 'continue_after_reveal',
    });
    expect(finishRes.ok).toBe(true);
    if (!finishRes.ok) return;
    expect(finishRes.state.phase).toBe('finished');

    // Caso C: p2 acepta sin desconfiar -> p1 gana directo
    const accepted = igualOMasAltoEngine.applyAction(truthLast.state, 'p2', {
      type: 'accept_win',
    });
    expect(accepted.ok).toBe(true);
    if (!accepted.ok) return;
    expect(accepted.state.phase).toBe('finished');
    expect(accepted.state.winnerId).toBe('p1');
  });
});

describe('Igual o más alto — seguridad (cero fugas de información)', () => {
  it('nunca expone cartas ocultas, mano del rival ni cartas boca abajo del pozo en toClientView', () => {
    const state = makeTwoPlayerState(99);
    const pA = state.turnPlayerId;
    const pB = pA === 'p1' ? 'p2' : 'p1';

    const playedCard = state.hands[pA]![0]!;
    const afterPlay = igualOMasAltoEngine.applyAction(state, pA, {
      type: 'play_card',
      cardId: playedCard.id,
      declaredValue: 4,
    });
    expect(afterPlay.ok).toBe(true);
    if (!afterPlay.ok) return;

    const viewForB = igualOMasAltoEngine.toClientView(afterPlay.state, pB);
    const serializedB = JSON.stringify(viewForB);

    // Ninguna carta oculta puede aparecer en la vista de pB
    for (const hidden of afterPlay.state.hiddenCards) {
      expect(serializedB).not.toContain(hidden.id);
    }

    // Ninguna carta de la mano de pA puede aparecer en la vista de pB
    for (const cardA of afterPlay.state.hands[pA]!) {
      expect(serializedB).not.toContain(cardA.id);
    }

    // La carta boca abajo en el pozo tampoco puede aparecer en la vista de pB
    expect(serializedB).not.toContain(playedCard.id);
    expect(viewForB.hiddenCardsCount).toBe(4);
    expect(viewForB.pileCount).toBe(1);
  });
});
