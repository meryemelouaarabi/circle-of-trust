import { request } from './socket';
import { useGame } from '../store/gameStore';

/** Exécute une action serveur et affiche l'erreur en darija si besoin. */
export async function act(event: string, payload: object = {}): Promise<boolean> {
  try { await request(event, payload); return true; } catch (e) { useGame.getState().toastError(e); return false; }
}
