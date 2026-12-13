export type RoomStatus = 'lobby' | 'playing' | 'finished';
export type Phase = 'idle' | 'selecting' | 'guessing' | 'reveal';

export interface Player {
  id: string;
  username: string;
  avatar: string;
  token: string; // credential de reconnexion du joueur (pas un secret de jeu)
  connected: boolean;
  active: boolean;
  ready: boolean;
  joinedAt: number;
  eliminatedAtRound?: number;
  timer?: ReturnType<typeof setTimeout>;
}

export interface Reveal {
  round: number;
  selectorId: string;
  targetId: string;
  guessedId: string | null;
  correct: boolean;
}

export interface Round {
  number: number;
  phase: Phase;
  selectorId: string;
  targetId?: string;
  deadline: number;
}

export interface Room {
  id: string;
  code: string;
  hostId: string;
  status: RoomStatus;
  players: Map<string, Player>;
  round?: Round;
  roundNumber: number;
  reveal?: Reveal;
  winnerId?: string;
  eliminationOrder: string[];
  history: Reveal[];
  phaseTimer?: ReturnType<typeof setTimeout>;
  tick?: ReturnType<typeof setInterval>;
  cleanup?: ReturnType<typeof setTimeout>;
}

export interface Emitter {
  toPlayer(playerId: string, event: string, payload?: unknown): void;
  toRoom(code: string, event: string, payload?: unknown): void;
}

export interface EngineOptions {
  minPlayers: number;
  maxPlayers: number;
  selectMs: number;
  guessMs: number;
  revealMs: number;
  lobbyGraceMs: number;
  abandonMs: number;
}

export const DEFAULT_OPTIONS: EngineOptions = {
  minPlayers: 3,
  maxPlayers: 20,
  selectMs: 30_000,
  guessMs: 30_000,
  revealMs: 6_000,
  lobbyGraceMs: 20_000,
  abandonMs: 45_000,
};

export type ErrorCode =
  | 'ROOM_NOT_FOUND' | 'ROOM_FULL' | 'GAME_STARTED' | 'NAME_TAKEN' | 'INVALID_NAME'
  | 'INVALID_SESSION' | 'NOT_HOST' | 'NOT_ENOUGH_PLAYERS' | 'NOT_ALL_READY' | 'BAD_STATE'
  | 'NOT_SELECTOR' | 'NOT_TARGET' | 'INVALID_TARGET' | 'INVALID_GUESS' | 'TIME_EXPIRED'
  | 'ALREADY_DONE' | 'RATE_LIMIT' | 'BAD_PAYLOAD' | 'NOT_IN_ROOM';

export class GameError extends Error {
  constructor(public code: ErrorCode) {
    super(code);
  }
}

export interface PublicPlayer {
  id: string;
  username: string;
  avatar: string;
  connected: boolean;
  active: boolean;
  ready: boolean;
  isHost: boolean;
}

export interface GameView {
  code: string;
  status: RoomStatus;
  hostId: string;
  me: { id: string; active: boolean; ready: boolean };
  players: PublicPlayer[];
  activeCount: number;
  roundNumber: number;
  phase: Phase;
  phaseSeconds: number;
  remaining: number;
  bombTargetId: string | null;
  role: 'selector' | 'target' | 'player';
  choices: string[];
  reveal: Reveal | null;
  winnerId: string | null;
  standings: { id: string; username: string; avatar: string; rank: number }[];
  history: Reveal[];
  minPlayers: number;
}
