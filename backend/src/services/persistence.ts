import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Player, Reveal, Room } from '../game-engine/types.js';

/** Persistance optionnelle (best-effort) : l'état de jeu réel reste en mémoire côté serveur. */
export interface Persistence {
  roomCreated(room: Room): void;
  playerSaved(room: Room, p: Player): void;
  playerRemoved(p: Player): void;
  roomStatus(room: Room): void;
  roundFinished(room: Room, r: Reveal): void;
  gameFinished(room: Room): void;
}

export class NoopPersistence implements Persistence {
  roomCreated() {}
  playerSaved() {}
  playerRemoved() {}
  roomStatus() {}
  roundFinished() {}
  gameFinished() {}
}

export class SupabasePersistence implements Persistence {
  private db: SupabaseClient;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(url: string, serviceKey: string) {
    this.db = createClient(url, serviceKey, { auth: { persistSession: false } });
  }

  private run(label: string, fn: () => PromiseLike<{ error: unknown }>) {
    this.queue = this.queue
      .then(fn)
      .then(({ error }) => error && console.error(`[supabase] ${label}`, error))
      .catch((e) => console.error(`[supabase] ${label}`, e));
  }

  roomCreated(r: Room) {
    this.run('rooms.insert', () =>
      this.db.from('rooms').insert({ id: r.id, room_code: r.code, host_player_id: r.hostId, status: r.status }));
  }
  playerSaved(r: Room, p: Player) {
    this.run('players.upsert', () =>
      this.db.from('players').upsert({
        id: p.id, room_id: r.id, username: p.username, avatar: p.avatar,
        connection_status: p.connected ? 'connected' : 'disconnected',
        game_status: p.active ? 'active' : 'eliminated', is_ready: p.ready,
      }));
  }
  playerRemoved(p: Player) {
    this.run('players.delete', () => this.db.from('players').delete().eq('id', p.id));
  }
  roomStatus(r: Room) {
    this.run('rooms.update', () =>
      this.db.from('rooms').update({ status: r.status, host_player_id: r.hostId }).eq('id', r.id));
  }
  roundFinished(r: Room, v: Reveal) {
    const roundId = crypto.randomUUID();
    this.run('rounds.insert', () =>
      this.db.from('rounds').insert({
        id: roundId, room_id: r.id, round_number: v.round, selector_id: v.selectorId,
        target_id: v.targetId, status: 'finished', ended_at: new Date().toISOString(),
      }));
    this.run('guesses.insert', () =>
      this.db.from('guesses').insert({
        round_id: roundId, target_player_id: v.targetId, guessed_player_id: v.guessedId, is_correct: v.correct,
      }));
  }
  gameFinished(r: Room) {
    this.run('game_results.insert', () =>
      this.db.from('game_results').insert({ room_id: r.id, winner_id: r.winnerId, total_rounds: r.roundNumber }));
    this.roomStatus(r);
  }
}
