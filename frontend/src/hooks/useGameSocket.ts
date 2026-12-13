import { useEffect } from 'react';
import { t } from '../i18n/darija';
import { request, socket } from '../services/socket';
import { useGame } from '../store/gameStore';
import type { GameView } from '../types';

export function useGameSocket() {
  useEffect(() => {
    const g = () => useGame.getState();
    const name = (id: string) => g().view?.players.find((p) => p.id === id)?.username ?? '';

    const onConnect = async () => {
      g().setConnected(true);
      const s = g().session;
      if (!s) return;
      try { await request('reconnect_player', s); } catch (e) { g().setSession(null); g().toastError(e); }
    };
    const handlers: Record<string, (d: any) => void> = {
      connect: onConnect,
      disconnect: () => g().setConnected(false),
      game_state: (v: GameView) => g().setView(v),
      timer_updated: (d: { remaining: number }) => g().setRemaining(d.remaining),
      player_joined: (d) => g().toast(t.joined(d.username), 'ok'),
      player_left: (d) => g().toast(t.left(d.username)),
      player_reconnected: (d) => g().toast(t.reconnected(d.username)),
      game_started: () => g().toast(t.gameStarted, 'ok'),
      selection_timeout: () => g().toast(t.selectionTimeout),
      player_eliminated: (d) => g().toast(t.playerEliminated(name(d.playerId)), 'bad'),
    };
    Object.entries(handlers).forEach(([e, h]) => socket.on(e, h));
    socket.connect();
    return () => Object.entries(handlers).forEach(([e, h]) => socket.off(e, h));
  }, []);
}
