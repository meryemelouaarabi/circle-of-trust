import { randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { buildView } from './views.js';
import { generateRoomCode } from '../utils/code.js';
import { NoopPersistence, Persistence } from '../services/persistence.js';
import {
  DEFAULT_OPTIONS, Emitter, EngineOptions, GameError, GameView, Phase, Player, Reveal, Room,
} from './types.js';

const AVATARS = ['🦊', '🐺', '🦁', '🐯', '🐼', '🐸', '🦉', '🐙', '🦄', '🐲', '🦅', '🐬', '🦋', '🐢', '🦈', '🐧', '🦜', '🐝', '🦖', '🐨', '🦔', '🐳', '🦩', '🐻'];
const NAME_RE = /^[\p{L}\p{N}_\- ]{2,16}$/u;

/**
 * Game Engine : indépendant de l'UI et de Socket.IO (communique via l'interface Emitter).
 * Toutes les règles sont exécutées ici, côté serveur. Node est mono-thread : chaque action est atomique.
 */
export class GameEngine {
  readonly rooms = new Map<string, Room>();
  private byPlayer = new Map<string, string>();
  readonly opts: EngineOptions;

  constructor(
    private emit: Emitter,
    private persist: Persistence = new NoopPersistence(),
    opts: Partial<EngineOptions> = {},
  ) {
    this.opts = { ...DEFAULT_OPTIONS, ...opts };
  }

  // ───────────── Salles & joueurs ─────────────
  createRoom(username: string) {
    const name = this.validName(username);
    let code = generateRoomCode();
    while (this.rooms.has(code)) code = generateRoomCode();
    const room: Room = {
      id: randomUUID(), code, hostId: '', status: 'lobby', players: new Map(),
      roundNumber: 0, eliminationOrder: [], history: [],
    };
    const player = this.addPlayer(room, name, true);
    room.hostId = player.id;
    this.rooms.set(code, room);
    this.persist.roomCreated(room);
    this.persist.playerSaved(room, player);
    this.emit.toPlayer(player.id, 'room_created', { code });
    this.broadcast(room);
    return { room, player };
  }

  joinRoom(code: string, username: string) {
    const room = this.rooms.get(String(code ?? '').trim().toUpperCase());
    if (!room) throw new GameError('ROOM_NOT_FOUND');
    if (room.status !== 'lobby') throw new GameError('GAME_STARTED');
    if (room.players.size >= this.opts.maxPlayers) throw new GameError('ROOM_FULL');
    const name = this.validName(username);
    if ([...room.players.values()].some((p) => p.username.toLowerCase() === name.toLowerCase())) {
      throw new GameError('NAME_TAKEN');
    }
    const player = this.addPlayer(room, name, false);
    this.persist.playerSaved(room, player);
    this.emit.toRoom(room.code, 'player_joined', { username: player.username });
    this.broadcast(room);
    return { room, player };
  }

  authenticate(code: string, playerId: string, token: string): Player {
    const room = this.rooms.get(String(code ?? '').toUpperCase());
    const p = room?.players.get(playerId);
    if (!room || !p || typeof token !== 'string') throw new GameError('INVALID_SESSION');
    const a = Buffer.from(p.token), b = Buffer.from(token);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new GameError('INVALID_SESSION');
    return p;
  }

  setConnected(playerId: string, connected: boolean) {
    const room = this.roomOf(playerId, false);
    const p = room?.players.get(playerId);
    if (!room || !p || p.connected === connected) return;
    p.connected = connected;
    clearTimeout(p.timer);
    this.persist.playerSaved(room, p);

    if (connected) {
      clearTimeout(room.cleanup);
      this.emit.toRoom(room.code, 'player_reconnected', { username: p.username });
    } else {
      if (![...room.players.values()].some((x) => x.connected)) {
        room.cleanup = setTimeout(() => this.destroyRoom(room), 10 * 60_000);
      }
      if (room.status === 'lobby') {
        p.timer = setTimeout(() => !p.connected && this.removeFromLobby(room, p), this.opts.lobbyGraceMs);
      } else if (room.status === 'playing' && p.active) {
        // 3.3 : sélectionneur déconnecté avant d'avoir placé la bombe → nouveau tirage + chrono réinitialisé
        if (room.round?.phase === 'selecting' && room.round.selectorId === p.id) this.startRound(room, true);
        this.scheduleAbandon(room, p, this.opts.abandonMs);
      }
    }
    this.broadcast(room);
  }

  leaveRoom(playerId: string) {
    const room = this.roomOf(playerId);
    const p = room.players.get(playerId)!;
    if (room.status !== 'playing') return this.removeFromLobby(room, p);
    p.connected = false;
    this.persist.playerSaved(room, p);
    if (p.active && room.round?.phase === 'guessing' && room.round.targetId === p.id) this.resolve(room, null);
    else this.scheduleAbandon(room, p, 0);
    this.broadcast(room);
  }

  setReady(playerId: string, ready: unknown) {
    const room = this.roomOf(playerId);
    if (room.status !== 'lobby') throw new GameError('BAD_STATE');
    if (typeof ready !== 'boolean') throw new GameError('BAD_PAYLOAD');
    const p = room.players.get(playerId)!;
    p.ready = ready;
    this.persist.playerSaved(room, p);
    this.broadcast(room);
  }

  // ───────────── Déroulement ─────────────
  startGame(playerId: string) {
    const room = this.roomOf(playerId);
    if (room.hostId !== playerId) throw new GameError('NOT_HOST');
    if (room.status !== 'lobby') throw new GameError('BAD_STATE');
    const all = [...room.players.values()];
    if (all.length < this.opts.minPlayers) throw new GameError('NOT_ENOUGH_PLAYERS');
    if (!all.every((p) => p.ready)) throw new GameError('NOT_ALL_READY');
    room.status = 'playing';
    room.roundNumber = 0;
    room.history = [];
    room.eliminationOrder = [];
    room.winnerId = undefined;
    all.forEach((p) => { p.active = true; this.persist.playerSaved(room, p); });
    this.persist.roomStatus(room);
    room.tick = setInterval(() => this.emitTimer(room), 1000);
    this.emit.toRoom(room.code, 'game_started', {});
    this.startRound(room, false);
  }

  placeBomb(playerId: string, targetId: unknown) {
    const room = this.roomOf(playerId);
    const r = room.round;
    if (room.status !== 'playing' || !r || r.phase !== 'selecting') throw new GameError('BAD_STATE');
    if (r.selectorId !== playerId) throw new GameError('NOT_SELECTOR');
    if (Date.now() > r.deadline) throw new GameError('TIME_EXPIRED');
    const t = typeof targetId === 'string' ? room.players.get(targetId) : undefined;
    if (!t || !t.active || !t.connected || t.id === playerId) throw new GameError('INVALID_TARGET');

    clearTimeout(room.phaseTimer);
    r.targetId = t.id;
    r.phase = 'guessing';
    r.deadline = Date.now() + this.opts.guessMs;
    room.phaseTimer = setTimeout(() => this.resolve(room, null), this.opts.guessMs);
    this.emit.toRoom(room.code, 'bomb_placed', { targetId: t.id }); // jamais le sélectionneur
    this.emit.toPlayer(t.id, 'private_target_notification', { round: r.number });
    this.broadcast(room);
  }

  submitGuess(playerId: string, guessedId: unknown) {
    const room = this.roomOf(playerId);
    const r = room.round;
    if (room.status !== 'playing' || !r) throw new GameError('BAD_STATE');
    if (r.phase === 'reveal') throw new GameError('ALREADY_DONE');
    if (r.phase !== 'guessing') throw new GameError('BAD_STATE');
    if (r.targetId !== playerId) throw new GameError('NOT_TARGET');
    if (Date.now() > r.deadline) throw new GameError('TIME_EXPIRED');
    const g = typeof guessedId === 'string' ? room.players.get(guessedId) : undefined;
    if (!g || !g.active || g.id === playerId) throw new GameError('INVALID_GUESS');
    this.emit.toRoom(room.code, 'guess_submitted', { targetId: playerId });
    this.resolve(room, g.id);
  }

  playAgain(playerId: string) {
    const room = this.roomOf(playerId);
    if (room.hostId !== playerId) throw new GameError('NOT_HOST');
    if (room.status !== 'finished') throw new GameError('BAD_STATE');
    for (const p of [...room.players.values()]) {
      if (!p.connected) { this.removeFromLobby(room, p, false); continue; }
      p.active = true;
      p.ready = p.id === room.hostId;
      this.persist.playerSaved(room, p);
    }
    Object.assign(room, { status: 'lobby', round: undefined, reveal: undefined, winnerId: undefined, roundNumber: 0, history: [], eliminationOrder: [] });
    this.persist.roomStatus(room);
    this.broadcast(room);
  }

  getView(playerId: string): GameView {
    const room = this.roomOf(playerId);
    return buildView(room, playerId, (ph) => this.phaseSeconds(ph), this.opts.minPlayers);
  }

  sendState(playerId: string) {
    const room = this.roomOf(playerId, false);
    if (room) this.emit.toPlayer(playerId, 'game_state', this.getView(playerId));
  }

  shutdown() {
    for (const room of this.rooms.values()) this.destroyRoom(room);
  }

  // ───────────── Interne ─────────────
  private startRound(room: Room, retry: boolean) {
    clearTimeout(room.phaseTimer);
    const candidates = [...room.players.values()].filter((p) => p.active && p.connected);
    if (candidates.length < 2) {
      room.round = undefined;
      room.phaseTimer = setTimeout(() => this.startRound(room, retry), 5000);
      return this.broadcast(room);
    }
    if (!retry) room.roundNumber++;
    const selector = candidates[randomInt(candidates.length)]; // tirage cryptographique côté serveur
    room.reveal = undefined;
    room.round = {
      number: room.roundNumber, phase: 'selecting', selectorId: selector.id,
      deadline: Date.now() + this.opts.selectMs,
    };
    room.phaseTimer = setTimeout(() => {
      if (room.round?.phase !== 'selecting') return;
      this.emit.toRoom(room.code, 'selection_timeout', {}); // 3.1 : aucune élimination, nouveau tirage
      this.startRound(room, true);
    }, this.opts.selectMs);
    this.emit.toRoom(room.code, 'round_started', { round: room.roundNumber, seconds: this.opts.selectMs / 1000 });
    this.emit.toPlayer(selector.id, 'private_selector_assigned', { round: room.roundNumber });
    this.broadcast(room);
  }

  private resolve(room: Room, guessedId: string | null) {
    const r = room.round;
    if (!r || r.phase !== 'guessing' || !r.targetId) return;
    clearTimeout(room.phaseTimer);
    const correct = guessedId === r.selectorId; // pas de réponse = incorrect (3.2)
    const reveal: Reveal = { round: r.number, selectorId: r.selectorId, targetId: r.targetId, guessedId, correct };
    room.reveal = reveal;
    room.history.push(reveal);
    this.persist.roundFinished(room, reveal);
    r.phase = 'reveal';
    r.deadline = Date.now() + this.opts.revealMs;
    if (!correct) {
      this.eliminate(room, room.players.get(r.targetId)!);
      this.emit.toRoom(room.code, 'player_eliminated', { playerId: r.targetId });
    }
    this.emit.toRoom(room.code, 'guess_result', { reveal });
    this.emit.toRoom(room.code, 'round_finished', { round: r.number });
    this.broadcast(room);
    room.phaseTimer = setTimeout(() => { if (!this.checkEnd(room)) this.startRound(room, false); }, this.opts.revealMs);
  }

  private eliminate(room: Room, p: Player) {
    if (!p.active) return;
    p.active = false;
    p.eliminatedAtRound = room.roundNumber;
    room.eliminationOrder.push(p.id);
    this.persist.playerSaved(room, p);
  }

  private checkEnd(room: Room): boolean {
    const alive = [...room.players.values()].filter((p) => p.active);
    if (alive.length > 1) return false;
    clearTimeout(room.phaseTimer);
    clearInterval(room.tick);
    room.status = 'finished';
    room.winnerId = alive[0]?.id;
    this.persist.gameFinished(room);
    this.emit.toRoom(room.code, 'game_finished', { winnerId: room.winnerId ?? null });
    this.broadcast(room);
    return true;
  }

  private scheduleAbandon(room: Room, p: Player, delay: number) {
    clearTimeout(p.timer);
    p.timer = setTimeout(() => {
      if (p.connected || !p.active || room.status !== 'playing') return;
      const r = room.round;
      const involved = r && (r.phase === 'reveal' || (r.phase === 'guessing' && (r.targetId === p.id || r.selectorId === p.id)));
      if (involved) return this.scheduleAbandon(room, p, 1000);
      this.eliminate(room, p);
      this.emit.toRoom(room.code, 'player_eliminated', { playerId: p.id, reason: 'abandon' });
      this.broadcast(room);
      this.checkEnd(room);
    }, delay);
  }

  private removeFromLobby(room: Room, p: Player, notify = true) {
    clearTimeout(p.timer);
    room.players.delete(p.id);
    this.byPlayer.delete(p.id);
    this.persist.playerRemoved(p);
    if (notify) this.emit.toRoom(room.code, 'player_left', { username: p.username });
    if (room.players.size === 0) return this.destroyRoom(room);
    if (room.hostId === p.id) {
      const next = [...room.players.values()].sort((a, b) => Number(b.connected) - Number(a.connected) || a.joinedAt - b.joinedAt)[0];
      room.hostId = next.id;
      next.ready = true;
      this.persist.roomStatus(room);
    }
    if (notify) this.broadcast(room);
  }

  private destroyRoom(room: Room) {
    clearTimeout(room.phaseTimer); clearInterval(room.tick); clearTimeout(room.cleanup);
    room.players.forEach((p) => { clearTimeout(p.timer); this.byPlayer.delete(p.id); });
    this.rooms.delete(room.code);
  }

  private addPlayer(room: Room, name: string, ready: boolean): Player {
    const used = new Set([...room.players.values()].map((p) => p.avatar));
    const free = AVATARS.filter((a) => !used.has(a));
    const pool = free.length ? free : AVATARS;
    const p: Player = {
      id: randomUUID(), username: name, avatar: pool[randomInt(pool.length)], token: randomUUID() + randomUUID(),
      connected: true, active: true, ready, joinedAt: Date.now(),
    };
    room.players.set(p.id, p);
    this.byPlayer.set(p.id, room.code);
    return p;
  }

  private validName(raw: unknown): string {
    const name = String(raw ?? '').trim().replace(/\s+/g, ' ');
    if (!NAME_RE.test(name)) throw new GameError('INVALID_NAME');
    return name;
  }

  private roomOf(playerId: string): Room;
  private roomOf(playerId: string, strict: false): Room | undefined;
  private roomOf(playerId: string, strict = true): Room | undefined {
    const room = this.rooms.get(this.byPlayer.get(playerId) ?? '');
    if (!room && strict) throw new GameError('NOT_IN_ROOM');
    return room;
  }

  private phaseSeconds(p: Phase) {
    return (p === 'selecting' ? this.opts.selectMs : p === 'guessing' ? this.opts.guessMs : this.opts.revealMs) / 1000;
  }

  private emitTimer(room: Room) {
    const r = room.round;
    if (r) this.emit.toRoom(room.code, 'timer_updated', { phase: r.phase, remaining: Math.max(0, Math.ceil((r.deadline - Date.now()) / 1000)) });
  }

  private broadcast(room: Room) {
    for (const p of room.players.values()) {
      if (p.connected) this.emit.toPlayer(p.id, 'game_state', buildView(room, p.id, (ph) => this.phaseSeconds(ph), this.opts.minPlayers));
    }
    if (room.status === 'lobby') {
      this.emit.toRoom(room.code, 'lobby_updated', {
        players: [...room.players.values()].map((p) => ({ id: p.id, username: p.username, avatar: p.avatar, ready: p.ready })),
      });
    }
  }
}
