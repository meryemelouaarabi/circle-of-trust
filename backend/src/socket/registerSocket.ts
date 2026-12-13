import type { Server, Socket } from 'socket.io';
import { GameEngine } from '../game-engine/GameEngine.js';
import { GameError } from '../game-engine/types.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

type Ack = (res: Record<string, unknown>) => void;

export function createEmitter(io: Server) {
  return {
    toPlayer: (id: string, event: string, payload?: unknown) => void io.to(`player:${id}`).emit(event, payload),
    toRoom: (code: string, event: string, payload?: unknown) => void io.to(`room:${code}`).emit(event, payload),
  };
}

export function registerSocket(io: Server, engine: GameEngine) {
  const sockets = new Map<string, Set<string>>(); // playerId -> socket ids (multi-onglets)

  io.on('connection', (socket: Socket) => {
    let playerId: string | null = null;
    const allowed = createRateLimiter();

    const bind = (id: string, code: string) => {
      if (playerId && playerId !== id) unbind();
      playerId = id;
      socket.join([`player:${id}`, `room:${code}`]);
      const set = sockets.get(id) ?? new Set();
      set.add(socket.id);
      sockets.set(id, set);
      engine.setConnected(id, true);
      engine.sendState(id);
    };
    const unbind = () => {
      if (!playerId) return;
      const set = sockets.get(playerId);
      set?.delete(socket.id);
      if (!set || set.size === 0) { sockets.delete(playerId); engine.setConnected(playerId, false); }
      playerId = null;
    };

    /** Enveloppe : rate-limit + validation + gestion d'erreurs. Le client ne reçoit que des codes d'erreur. */
    const on = (event: string, fn: (data: any) => Record<string, unknown> | void) =>
      socket.on(event, (data: unknown, ack?: Ack) => {
        const reply: Ack = typeof ack === 'function' ? ack : () => {};
        try {
          if (!allowed()) throw new GameError('RATE_LIMIT');
          const d = data && typeof data === 'object' ? data : {};
          reply({ ok: true, ...(fn(d) ?? {}) });
        } catch (e) {
          if (e instanceof GameError) reply({ ok: false, error: e.code });
          else { console.error(`[socket:${event}]`, e); reply({ ok: false, error: 'BAD_PAYLOAD' }); }
        }
      });
    const me = () => { if (!playerId) throw new GameError('NOT_IN_ROOM'); return playerId; };

    on('create_room', ({ username }) => {
      const { room, player } = engine.createRoom(username);
      bind(player.id, room.code);
      return { code: room.code, playerId: player.id, token: player.token };
    });
    on('join_room', ({ username, code }) => {
      const { room, player } = engine.joinRoom(code, username);
      bind(player.id, room.code);
      return { code: room.code, playerId: player.id, token: player.token };
    });
    on('reconnect_player', ({ code, playerId: id, token }) => {
      const p = engine.authenticate(code, id, token);
      bind(p.id, String(code).toUpperCase());
    });
    on('leave_room', () => { const id = me(); engine.leaveRoom(id); unbind(); socket.rooms.forEach((r) => r !== socket.id && socket.leave(r)); });
    on('player_ready', ({ ready }) => engine.setReady(me(), ready));
    on('start_game', () => engine.startGame(me()));
    on('place_bomb', ({ targetId }) => engine.placeBomb(me(), targetId));
    on('submit_guess', ({ guessedId }) => engine.submitGuess(me(), guessedId));
    on('play_again', () => engine.playAgain(me()));

    socket.on('disconnect', unbind);
  });
}
