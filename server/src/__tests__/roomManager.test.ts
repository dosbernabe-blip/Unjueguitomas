import { describe, expect, it } from 'vitest';
import { ROOM_INACTIVITY_TTL_MS, RoomManager } from '../rooms/roomManager.js';

describe('RoomManager — salas, reconexión y limpieza', () => {
  it('crea sala con código de 4 caracteres, une jugadores y transfiere host al salir', () => {
    const manager = new RoomManager({ revealAutoAdvanceMs: 0 });

    const created = manager.createRoom('sock_1', 'Berni');
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    expect(created.data.roomCode).toMatch(/^[A-Z2-9]{4}$/);
    expect(created.room.hostId).toBe(created.data.playerId);

    const joined = manager.joinRoom('sock_2', created.data.roomCode.toLowerCase(), 'Sofi');
    expect(joined.ok).toBe(true);
    if (!joined.ok) return;

    expect(joined.room.players).toHaveLength(2);

    // Host sale explícitamente -> Sofi hereda el rol de host
    const left = manager.leaveRoom('sock_1');
    expect(left.room).not.toBeNull();
    expect(left.room?.hostId).toBe(joined.data.playerId);
    expect(left.room?.players).toHaveLength(1);
  });

  it('reconecta a un jugador con su sessionToken y conserva su mano durante una partida', () => {
    const manager = new RoomManager({ revealAutoAdvanceMs: 0 });

    const c = manager.createRoom('sock_1', 'Ana');
    expect(c.ok).toBe(true);
    if (!c.ok) return;

    const j = manager.joinRoom('sock_2', c.data.roomCode, 'Beto');
    expect(j.ok).toBe(true);
    if (!j.ok) return;

    const started = manager.startGame('sock_1');
    expect(started.ok).toBe(true);
    if (!started.ok) return;

    const handBefore = manager
      .buildClientState(started.room, j.data.playerId)
      .game?.myHand.map((card) => card.id);

    // Beto pierde conexión
    const afterDisc = manager.handleDisconnect('sock_2');
    expect(afterDisc?.players.find((p) => p.id === j.data.playerId)?.connected).toBe(false);

    // Token inválido es rechazado
    const badRecon = manager.reconnectPlayer('sock_3', c.data.roomCode, 'token-falso');
    expect(badRecon.ok).toBe(false);

    // Token válido recupera sesión y mano exacta
    const goodRecon = manager.reconnectPlayer(
      'sock_3',
      c.data.roomCode,
      j.data.sessionToken,
    );
    expect(goodRecon.ok).toBe(true);
    if (!goodRecon.ok) return;

    const handAfter = manager
      .buildClientState(goodRecon.room, j.data.playerId)
      .game?.myHand.map((card) => card.id);

    expect(handAfter).toEqual(handBefore);
    expect(goodRecon.data.previousSocketId).toBeNull();
    expect(goodRecon.room.players.find((p) => p.id === j.data.playerId)?.connected).toBe(true);

    // Si otro socket toma una sesión aún conectada, informa el socket anterior
    const takeover = manager.reconnectPlayer(
      'sock_4',
      c.data.roomCode,
      j.data.sessionToken,
    );
    expect(takeover.ok).toBe(true);
    if (!takeover.ok) return;
    expect(takeover.data.previousSocketId).toBe('sock_3');
  });

  it('limpia automáticamente las salas inactivas luego de 30 minutos', () => {
    let clock = 1_000_000;
    const closed: string[] = [];
    const manager = new RoomManager({
      now: () => clock,
      revealAutoAdvanceMs: 0,
      onRoomClosed: (code) => closed.push(code),
    });

    const created = manager.createRoom('sock_1', 'Lucas');
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    // A los 10 minutos sigue viva
    clock += 10 * 60 * 1000;
    expect(manager.cleanupInactiveRooms()).toHaveLength(0);
    expect(manager.getRoomCount()).toBe(1);

    // Pasados 30 minutos se elimina
    clock += ROOM_INACTIVITY_TTL_MS + 1;
    const removed = manager.cleanupInactiveRooms();
    expect(removed).toEqual([created.data.roomCode]);
    expect(closed).toEqual([created.data.roomCode]);
    expect(manager.getRoomCount()).toBe(0);
  });

  it('envía y conserva mensajes de mini chat acotados a la sala', () => {
    const manager = new RoomManager({ revealAutoAdvanceMs: 0 });
    const c = manager.createRoom('sock_1', 'Berni');
    expect(c.ok).toBe(true);
    if (!c.ok) return;

    const emptyRes = manager.sendChatMessage('sock_1', '   ');
    expect(emptyRes.ok).toBe(false);

    const okRes = manager.sendChatMessage('sock_1', '  Hola amor!  ');
    expect(okRes.ok).toBe(true);
    if (!okRes.ok) return;

    expect(okRes.data.text).toBe('Hola amor!');
    expect(okRes.data.playerName).toBe('Berni');

    const state = manager.buildClientState(okRes.room, c.data.playerId);
    expect(state.chatMessages).toHaveLength(1);
    expect(state.chatMessages[0]?.text).toBe('Hola amor!');
  });
});
