export function broadcastRoomState(io, manager, room) {
    for (const player of room.players) {
        if (!player.socketId || !player.connected)
            continue;
        const view = manager.buildClientState(room, player.id);
        io.to(player.socketId).emit('room:state', view);
    }
}
export function registerSocketHandlers(io, manager) {
    io.on('connection', (socket) => {
        socket.on('room:create', (payload, ack) => {
            const res = manager.createRoom(socket.id, payload.nickname, payload.mode);
            if (!res.ok) {
                ack({ ok: false, error: res.error });
                return;
            }
            socket.join(res.room.code);
            ack({ ok: true, data: res.data });
            broadcastRoomState(io, manager, res.room);
        });
        socket.on('room:join', (payload, ack) => {
            const res = manager.joinRoom(socket.id, payload.roomCode, payload.nickname);
            if (!res.ok) {
                ack({ ok: false, error: res.error });
                return;
            }
            socket.join(res.room.code);
            ack({ ok: true, data: res.data });
            broadcastRoomState(io, manager, res.room);
        });
        socket.on('room:reconnect', (payload, ack) => {
            const res = manager.reconnectPlayer(socket.id, payload.roomCode, payload.sessionToken);
            if (!res.ok) {
                ack({ ok: false, error: res.error });
                return;
            }
            if (res.data.previousSocketId) {
                const oldSocket = io.sockets.sockets.get(res.data.previousSocketId);
                oldSocket?.leave(res.room.code);
                oldSocket?.emit('room:closed', {
                    reason: 'Tu sesión se abrió en otra pestaña.',
                });
            }
            socket.join(res.room.code);
            ack({
                ok: true,
                data: { roomCode: res.data.roomCode, playerId: res.data.playerId },
            });
            broadcastRoomState(io, manager, res.room);
        });
        socket.on('room:sync', () => {
            const ctx = manager.getSocketContext(socket.id);
            if (!ctx)
                return;
            const view = manager.buildClientState(ctx.room, ctx.player.id);
            socket.emit('room:state', view);
        });
        socket.on('room:select_mode', (payload, ack) => {
            const res = manager.selectMode(socket.id, payload.mode);
            if (!res.ok) {
                ack({ ok: false, error: res.error });
                return;
            }
            ack({ ok: true, data: undefined });
            broadcastRoomState(io, manager, res.room);
        });
        socket.on('room:update_config', (payload, ack) => {
            const res = manager.updateUnoConfig(socket.id, payload.unoOriginal);
            if (!res.ok) {
                ack({ ok: false, error: res.error });
                return;
            }
            ack({ ok: true, data: undefined });
            broadcastRoomState(io, manager, res.room);
        });
        socket.on('game:start', (ack) => {
            const res = manager.startGame(socket.id);
            if (!res.ok) {
                ack({ ok: false, error: res.error });
                return;
            }
            ack({ ok: true, data: undefined });
            broadcastRoomState(io, manager, res.room);
        });
        socket.on('game:rematch', (ack) => {
            const res = manager.startGame(socket.id);
            if (!res.ok) {
                ack({ ok: false, error: res.error });
                return;
            }
            ack({ ok: true, data: undefined });
            broadcastRoomState(io, manager, res.room);
        });
        socket.on('game:action', (payload, ack) => {
            const res = manager.applyGameAction(socket.id, payload.action);
            if (!res.ok) {
                ack({ ok: false, error: res.error });
                return;
            }
            ack({ ok: true, data: undefined });
            broadcastRoomState(io, manager, res.room);
        });
        socket.on('room:leave', (ack) => {
            const { room } = manager.leaveRoom(socket.id);
            for (const joined of socket.rooms) {
                if (joined !== socket.id) {
                    socket.leave(joined);
                }
            }
            if (room) {
                broadcastRoomState(io, manager, room);
            }
            ack?.({ ok: true, data: undefined });
        });
        socket.on('disconnect', () => {
            const room = manager.handleDisconnect(socket.id);
            if (room) {
                broadcastRoomState(io, manager, room);
            }
        });
    });
}
//# sourceMappingURL=handlers.js.map