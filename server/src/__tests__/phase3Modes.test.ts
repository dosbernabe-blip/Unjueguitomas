import { describe, expect, it } from 'vitest';
import { buildNumeric40Deck, buildUno108Deck } from '../games/deck.js';
import { desconfioCiegoEngine } from '../games/desconfioCiego.js';
import { elRegaloEngine, type ElRegaloState } from '../games/elRegalo.js';
import { unoOriginalEngine, type UnoOriginalState } from '../games/unoOriginal.js';

function createRng(seed = 123): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Mazos numéricos (40) y UNO completo (108)', () => {
  it('arma 40 cartas numéricas (0-9 x 4 colores) sin duplicados', () => {
    const deck = buildNumeric40Deck();
    expect(deck).toHaveLength(40);
    expect(new Set(deck.map((c) => c.id)).size).toBe(40);
  });

  it('arma el mazo oficial de UNO de exactamente 108 cartas', () => {
    const deck = buildUno108Deck();
    expect(deck).toHaveLength(108);
    expect(new Set(deck.map((c) => c.id)).size).toBe(108);
    expect(deck.filter((c) => c.value === 0)).toHaveLength(4);
    expect(deck.filter((c) => c.value === 'wild')).toHaveLength(4);
    expect(deck.filter((c) => c.value === 'wild4')).toHaveLength(4);
    expect(deck.filter((c) => c.value === 'draw2')).toHaveLength(8);
  });
});

describe('Modo 2: El Regalo', () => {
  it('reparte 10 cartas por jugador en 1v1 con 20 ocultas y nunca filtra el regalo pendiente', () => {
    const state = elRegaloEngine.createInitialState(
      ['p1', 'p2'],
      { p1: 'Ana', p2: 'Beto' },
      createRng(5),
    );
    expect(state.hands.p1).toHaveLength(10);
    expect(state.hands.p2).toHaveLength(10);
    expect(state.hiddenCards).toHaveLength(20);

    const giver = state.turnPlayerId;
    const target = giver === 'p1' ? 'p2' : 'p1';
    const giftCard = state.hands[giver]![0]!;

    const offered = elRegaloEngine.applyAction(state, giver, {
      type: 'offer_gift',
      cardId: giftCard.id,
      targetPlayerId: target,
      declaredColor: 'red',
    });
    expect(offered.ok).toBe(true);
    if (!offered.ok) return;

    // Seguridad: el receptor NO puede ver la carta regalada antes de responder
    const targetView = elRegaloEngine.toClientView(offered.state, target);
    const serialized = JSON.stringify(targetView);
    expect(serialized).not.toContain(giftCard.id);
    for (const hidden of offered.state.hiddenCards) {
      expect(serialized).not.toContain(hidden.id);
    }

    // Si el rival acierta, la carta va a la mesa del que regaló
    const wasTruth = giftCard.color === 'red';
    const responded = elRegaloEngine.applyAction(offered.state, target, {
      type: 'respond_gift',
      believes: wasTruth,
    });
    expect(responded.ok).toBe(true);
    if (!responded.ok) return;
    expect(responded.state.lastReveal?.responderCorrect).toBe(true);
    expect(responded.state.tableCards[giver]).toHaveLength(1);
    expect(responded.state.tableCards[target]).toHaveLength(0);
  });

  it('pierde el primero en acumular 4 cartas del mismo color en su mesa', () => {
    const base = elRegaloEngine.createInitialState(
      ['p1', 'p2'],
      { p1: 'Ana', p2: 'Beto' },
      createRng(11),
    );
    const controlled: ElRegaloState = {
      ...base,
      phase: 'choosing_gift',
      turnPlayerId: 'p1',
      hands: {
        p1: [
          { id: 'g1', color: 'red', value: 5 },
          { id: 'g2', color: 'blue', value: 2 },
        ],
        p2: [{ id: 'g3', color: 'green', value: 3 }],
      },
      tableCards: {
        p1: [],
        p2: [
          { id: 't1', color: 'red', value: 1 },
          { id: 't2', color: 'red', value: 2 },
          { id: 't3', color: 'red', value: 3 },
        ],
      },
    };

    const r1 = elRegaloEngine.applyAction(controlled, 'p1', {
      type: 'offer_gift',
      cardId: 'g1',
      targetPlayerId: 'p2',
      declaredColor: 'red',
    });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;

    // p2 dice "Mentira" cuando era verdad (roja) -> recibe la 4ta roja y pierde!
    const r2 = elRegaloEngine.applyAction(r1.state, 'p2', {
      type: 'respond_gift',
      believes: false,
    });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect(r2.state.loserId).toBe('p2');
    expect(r2.state.winnerId).toBe('p1');
    expect(r2.state.loseReason).toBe('four_same_color');
    expect(r2.state.lastReveal?.causedEnd).toBe(true);
  });
});

describe('Modo 3: Desconfío Ciego', () => {
  it('exige coincidir en color o número y resuelve desconfío solo sobre la última carta', () => {
    const state = desconfioCiegoEngine.createInitialState(
      ['p1', 'p2'],
      { p1: 'Ana', p2: 'Beto' },
      createRng(21),
    );
    expect(state.hands.p1).toHaveLength(10);
    expect(state.hands.p2).toHaveLength(10);
    expect(state.hiddenCards).toHaveLength(20);

    const pA = state.turnPlayerId;
    const pB = pA === 'p1' ? 'p2' : 'p1';
    const cardA = state.hands[pA]![0]!;
    const cardB = state.hands[pB]![0]!;

    // pA canta 4 azul (probablemente miente)
    const r1 = desconfioCiegoEngine.applyAction(state, pA, {
      type: 'play_blind_card',
      cardId: cardA.id,
      declaredColor: 'blue',
      declaredValue: 4,
    });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;

    // pB intenta cantar 7 rojo (ni azul ni 4) -> rechazado
    const invalid = desconfioCiegoEngine.applyAction(r1.state, pB, {
      type: 'play_blind_card',
      cardId: cardB.id,
      declaredColor: 'red',
      declaredValue: 7,
    });
    expect(invalid.ok).toBe(false);

    // pB canta 4 rojo (coincide número) -> válido
    const r2 = desconfioCiegoEngine.applyAction(r1.state, pB, {
      type: 'play_blind_card',
      cardId: cardB.id,
      declaredColor: 'red',
      declaredValue: 4,
    });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;

    // Seguridad: pA no ve la carta jugada de pB ni las ocultas
    const viewA = desconfioCiegoEngine.toClientView(r2.state, pA);
    const serialized = JSON.stringify(viewA);
    expect(serialized).not.toContain(cardB.id);
    for (const h of r2.state.hiddenCards) {
      expect(serialized).not.toContain(h.id);
    }

    // pA desconfía de pB
    const challenged = desconfioCiegoEngine.applyAction(r2.state, pA, {
      type: 'challenge',
    });
    expect(challenged.ok).toBe(true);
    if (!challenged.ok) return;
    expect(challenged.state.lastReveal?.challengedCard.id).toBe(cardB.id);
    expect(challenged.state.lastReveal?.cardsPickedUp).toBe(2);
  });
});

describe('Modo 4: UNO Original', () => {
  it('reparte 7 cartas, respeta reversa en 1v1, acumulación de +2/+4 y penalización de UNO', () => {
    const base = unoOriginalEngine.createInitialState(
      ['p1', 'p2'],
      { p1: 'Ana', p2: 'Beto' },
      createRng(33),
      {
        unoOriginal: {
          stackDrawCards: true,
          drawUntilPlayable: false,
          unoPenalty: true,
        },
      },
    );

    expect(base.hands.p1).toHaveLength(7);
    expect(base.hands.p2).toHaveLength(7);

    // Estado controlado para probar: reversa en 1v1, stack +2/+2 y penalización ¡UNO!
    const controlled: UnoOriginalState = {
      ...base,
      turnPlayerId: 'p1',
      activeColor: 'red',
      discardPile: [{ id: 'd_0', color: 'red', value: 5 }],
      hands: {
        p1: [
          { id: 'c_rev', color: 'red', value: 'reverse' },
          { id: 'c_d2a', color: 'red', value: 'draw2' },
          { id: 'c_r9', color: 'red', value: 9 },
        ],
        p2: [
          { id: 'c_d2b', color: 'blue', value: 'draw2' },
          { id: 'c_g1', color: 'green', value: 1 },
        ],
      },
      pendingDrawCount: 0,
      pendingDrawType: null,
      unoSafePlayerIds: [],
      unoVulnerablePlayerId: null,
    };

    // 1. Reversa en 1v1 repite turno de p1
    const afterRev = unoOriginalEngine.applyAction(controlled, 'p1', {
      type: 'play_uno_card',
      cardId: 'c_rev',
    });
    expect(afterRev.ok).toBe(true);
    if (!afterRev.ok) return;
    expect(afterRev.state.turnPlayerId).toBe('p1');

    // 2. p1 tira +2 SIN cantar UNO -> queda con 1 carta vulnerable y pendingDrawCount = 2
    const afterD2a = unoOriginalEngine.applyAction(afterRev.state, 'p1', {
      type: 'play_uno_card',
      cardId: 'c_d2a',
    });
    expect(afterD2a.ok).toBe(true);
    if (!afterD2a.ok) return;
    expect(afterD2a.state.pendingDrawCount).toBe(2);
    expect(afterD2a.state.unoVulnerablePlayerId).toBe('p1');

    // 3. p2 atrapa a p1 sin cantar UNO -> p1 roba 2 cartas
    const caught = unoOriginalEngine.applyAction(afterD2a.state, 'p2', {
      type: 'catch_uno',
    });
    expect(caught.ok).toBe(true);
    if (!caught.ok) return;
    expect(caught.state.hands.p1).toHaveLength(3);
    expect(caught.state.unoVulnerablePlayerId).toBeNull();

    // 4. p2 acumula otro +2 encima -> pendingDrawCount pasa a 4 y vuelve el turno a p1
    const stacked = unoOriginalEngine.applyAction(caught.state, 'p2', {
      type: 'play_uno_card',
      cardId: 'c_d2b',
    });
    expect(stacked.ok).toBe(true);
    if (!stacked.ok) return;
    expect(stacked.state.pendingDrawCount).toBe(4);
    expect(stacked.state.turnPlayerId).toBe('p1');

    // 5. p1 roba las 4 acumuladas
    const drew4 = unoOriginalEngine.applyAction(stacked.state, 'p1', {
      type: 'draw_card',
    });
    expect(drew4.ok).toBe(true);
    if (!drew4.ok) return;
    expect(drew4.state.hands.p1).toHaveLength(7);
    expect(drew4.state.pendingDrawCount).toBe(0);
    expect(drew4.state.turnPlayerId).toBe('p2');
  });

  it('nunca filtra el mazo de robo ni la mano del rival en toClientView', () => {
    const state = unoOriginalEngine.createInitialState(
      ['p1', 'p2'],
      { p1: 'Ana', p2: 'Beto' },
      createRng(77),
    );
    const view1 = unoOriginalEngine.toClientView(state, 'p1');
    const serialized = JSON.stringify(view1);

    for (const c of state.hands.p2!) {
      expect(serialized).not.toContain(c.id);
    }
    for (const c of state.drawPile) {
      expect(serialized).not.toContain(c.id);
    }
  });
});
