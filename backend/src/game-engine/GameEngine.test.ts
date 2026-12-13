import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameEngine } from './GameEngine.js';
import type { GameView } from './types.js';

function setup() {
  const views = new Map<string, GameView>();
  const engine = new GameEngine({
    toPlayer: (id, ev, p) => { if (ev === 'game_state') views.set(id, p as GameView); },
    toRoom: () => {},
  });
  return { engine, views };
}
function lobby(engine: GameEngine, n: number) {
  const host = engine.createRoom('Host');
  const players = [host.player];
  for (let i = 1; i < n; i++) players.push(engine.joinRoom(host.room.code, `P${i}`).player);
  players.forEach((p) => engine.setReady(p.id, true));
  return { room: host.room, players, host: host.player };
}
const selectorOf = (engine: GameEngine, ps: { id: string }[]) => ps.find((p) => engine.getView(p.id).role === 'selector')!;

describe('Circle of Trust engine', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('refuse le démarrage à 2 joueurs et le 21e joueur', () => {
    const { engine } = setup();
    const { players, host, room } = lobby(engine, 2);
    expect(() => engine.startGame(host.id)).toThrow();
    for (let i = 2; i < 20; i++) engine.joinRoom(room.code, `X${i}`);
    expect(room.players.size).toBe(20);
    expect(() => engine.joinRoom(room.code, 'Extra')).toThrow();
    expect(players.length).toBe(2);
  });

  it('un seul sélectionneur, jamais exposé dans la vue des autres', () => {
    const { engine } = setup();
    const { players, host } = lobby(engine, 4);
    engine.startGame(host.id);
    expect(players.filter((p) => engine.getView(p.id).role === 'selector')).toHaveLength(1);
    players.forEach((p) => expect(JSON.stringify(engine.getView(p.id))).not.toContain('selectorId'));
  });

  it('seul le sélectionneur place la bombe, pas sur lui-même', () => {
    const { engine } = setup();
    const { players, host } = lobby(engine, 3);
    engine.startGame(host.id);
    const sel = selectorOf(engine, players);
    const other = players.find((p) => p.id !== sel.id)!;
    expect(() => engine.placeBomb(other.id, sel.id)).toThrow();
    expect(() => engine.placeBomb(sel.id, sel.id)).toThrow();
    engine.placeBomb(sel.id, other.id);
    expect(() => engine.placeBomb(sel.id, other.id)).toThrow();
  });

  it('réponse correcte = reste ; incorrecte = éliminé ; double soumission refusée', () => {
    const { engine } = setup();
    const { players, host } = lobby(engine, 3);
    engine.startGame(host.id);
    let sel = selectorOf(engine, players);
    let target = players.find((p) => p.id !== sel.id)!;
    engine.placeBomb(sel.id, target.id);
    engine.submitGuess(target.id, sel.id);
    expect(engine.getView(target.id).me.active).toBe(true);
    expect(() => engine.submitGuess(target.id, sel.id)).toThrow();
    vi.advanceTimersByTime(6100);

    sel = selectorOf(engine, players);
    target = players.find((p) => p.id !== sel.id)!;
    const wrong = players.find((p) => p.id !== sel.id && p.id !== target.id)!;
    engine.placeBomb(sel.id, target.id);
    engine.submitGuess(target.id, wrong.id);
    expect(engine.getView(target.id).me.active).toBe(false);
  });

  it('temps de réponse expiré = éliminé, jusqu\'au dernier joueur (gagnant)', () => {
    const { engine } = setup();
    const { players, host } = lobby(engine, 3);
    engine.startGame(host.id);
    for (let i = 0; i < 2; i++) {
      const sel = selectorOf(engine, players);
      const t = players.find((p) => p.id !== sel.id && engine.getView(p.id).me.active)!;
      engine.placeBomb(sel.id, t.id);
      vi.advanceTimersByTime(30_100 + 6100);
    }
    const v = engine.getView(host.id);
    expect(v.status).toBe('finished');
    expect(v.winnerId).toBeTruthy();
    expect(v.standings).toHaveLength(3);
  });

  it('sélection expirée : aucune élimination, nouveau tirage', () => {
    const { engine } = setup();
    const { players, host } = lobby(engine, 3);
    engine.startGame(host.id);
    vi.advanceTimersByTime(30_100);
    expect(engine.getView(host.id).activeCount).toBe(3);
    expect(engine.getView(host.id).roundNumber).toBe(1);
    expect(players.filter((p) => engine.getView(p.id).role === 'selector')).toHaveLength(1);
  });
});
