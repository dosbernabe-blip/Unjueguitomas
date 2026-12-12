const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 4;
export class RoomStore {
    rooms = new Map();
    socketIndex = new Map();
    generateUniqueCode(rng = Math.random) {
        for (let attempt = 0; attempt < 200; attempt++) {
            let code = '';
            for (let i = 0; i < CODE_LENGTH; i++) {
                code += CODE_ALPHABET[Math.floor(rng() * CODE_ALPHABET.length)];
            }
            if (!this.rooms.has(code)) {
                return code;
            }
        }
        throw new Error('No se pudo generar un código de sala disponible.');
    }
    get(code) {
        return this.rooms.get(code.trim().toUpperCase());
    }
    set(room) {
        this.rooms.set(room.code, room);
    }
    delete(code) {
        const room = this.rooms.get(code);
        if (!room)
            return;
        if (room.revealTimer) {
            clearTimeout(room.revealTimer);
        }
        for (const player of room.players) {
            if (player.socketId) {
                this.socketIndex.delete(player.socketId);
            }
        }
        this.rooms.delete(code);
    }
    bindSocket(socketId, roomCode, playerId) {
        this.socketIndex.set(socketId, { roomCode, playerId });
    }
    unbindSocket(socketId) {
        this.socketIndex.delete(socketId);
    }
    findBySocket(socketId) {
        const entry = this.socketIndex.get(socketId);
        if (!entry)
            return null;
        const room = this.rooms.get(entry.roomCode);
        if (!room) {
            this.socketIndex.delete(socketId);
            return null;
        }
        const player = room.players.find((p) => p.id === entry.playerId);
        if (!player) {
            this.socketIndex.delete(socketId);
            return null;
        }
        return { room, player };
    }
    values() {
        return this.rooms.values();
    }
    size() {
        return this.rooms.size;
    }
}
//# sourceMappingURL=roomStore.js.map