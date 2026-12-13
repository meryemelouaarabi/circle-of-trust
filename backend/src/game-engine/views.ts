import { GameView, Phase, Room, PublicPlayer } from './types.js';

/**
 * Construit la vue PERSONNALISÉE d'un joueur.
 * Le selectorId n'apparaît que dans `reveal` (phase de révélation) ou `history` (déjà révélé).
 * Les `choices` ne sont donnés qu'au joueur qui doit agir.
 */
export function buildView(
  room: Room,
  viewerId: string,
  phaseSeconds: (p: Phase) => number,
  minPlayers: number,
): GameView {
  const me = room.players.get(viewerId)!;
  const r = room.round;
  const players: PublicPlayer[] = [...room.players.values()]
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((p) => ({
      id: p.id, username: p.username, avatar: p.avatar, connected: p.connected,
      active: p.active, ready: p.ready, isHost: p.id === room.hostId,
    }));

  const playing = room.status === 'playing' && r;
  let role: GameView['role'] = 'player';
  let choices: string[] = [];
  if (playing && me.active) {
    if (r.phase === 'selecting' && r.selectorId === viewerId) {
      role = 'selector';
      choices = [...room.players.values()].filter((p) => p.active && p.connected && p.id !== viewerId).map((p) => p.id);
    } else if (r.phase === 'guessing' && r.selectorId === viewerId) {
      role = 'selector';
    } else if (r.phase === 'guessing' && r.targetId === viewerId) {
      role = 'target';
      choices = [...room.players.values()].filter((p) => p.active && p.id !== viewerId).map((p) => p.id);
    }
  }

  const ranked = rank(room);
  return {
    code: room.code,
    status: room.status,
    hostId: room.hostId,
    me: { id: me.id, active: me.active, ready: me.ready },
    players,
    activeCount: players.filter((p) => p.active).length,
    roundNumber: room.roundNumber,
    phase: room.status === 'playing' ? (r?.phase ?? 'idle') : 'idle',
    phaseSeconds: phaseSeconds(r?.phase ?? 'idle'),
    remaining: r ? Math.max(0, Math.ceil((r.deadline - Date.now()) / 1000)) : 0,
    bombTargetId: playing && r.phase !== 'selecting' ? (r.targetId ?? null) : null,
    role,
    choices,
    reveal: room.status === 'playing' && r?.phase === 'reveal' ? (room.reveal ?? null) : null,
    winnerId: room.winnerId ?? null,
    standings: room.status === 'finished' ? ranked : [],
    history: room.status === 'finished' ? room.history : [],
    minPlayers,
  };
}

function rank(room: Room) {
  const winner = room.winnerId ? room.players.get(room.winnerId) : undefined;
  const order = [...room.eliminationOrder].reverse();
  const list = [...(winner ? [winner.id] : []), ...order];
  return list
    .map((id, i) => ({ p: room.players.get(id), i }))
    .filter((x) => x.p)
    .map(({ p, i }) => ({ id: p!.id, username: p!.username, avatar: p!.avatar, rank: i + 1 }));
}
