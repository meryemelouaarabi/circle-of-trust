export type Phase = 'idle' | 'selecting' | 'guessing' | 'reveal';
export interface PublicPlayer { id: string; username: string; avatar: string; connected: boolean; active: boolean; ready: boolean; isHost: boolean }
export interface Reveal { round: number; selectorId: string; targetId: string; guessedId: string | null; correct: boolean }
export interface GameView {
  code: string;
  status: 'lobby' | 'playing' | 'finished';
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
export interface Session { code: string; playerId: string; token: string }
export interface Toast { id: number; text: string; kind: 'info' | 'ok' | 'bad' }
