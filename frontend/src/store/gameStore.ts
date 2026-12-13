import { create } from 'zustand';
import { errorText } from '../i18n/darija';
import type { GameView, Session, Toast } from '../types';

const KEY = 'cot_session'; // uniquement les identifiants du joueur ; aucun secret de jeu
const load = (): Session | null => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; }
};

interface State {
  session: Session | null;
  view: GameView | null;
  remaining: number;
  connected: boolean;
  toasts: Toast[];
  setSession: (s: Session | null) => void;
  setView: (v: GameView | null) => void;
  setRemaining: (n: number) => void;
  setConnected: (c: boolean) => void;
  toast: (text: string, kind?: Toast['kind']) => void;
  toastError: (code: unknown) => void;
}

let n = 0;
export const useGame = create<State>((set, get) => ({
  session: load(),
  view: null,
  remaining: 0,
  connected: false,
  toasts: [],
  setSession: (session) => {
    try { session ? localStorage.setItem(KEY, JSON.stringify(session)) : localStorage.removeItem(KEY); } catch { /* ignore */ }
    set({ session, ...(session ? {} : { view: null }) });
  },
  setView: (view) => set({ view, remaining: view?.remaining ?? 0 }),
  setRemaining: (remaining) => set({ remaining }),
  setConnected: (connected) => set({ connected }),
  toast: (text, kind = 'info') => {
    const id = ++n;
    set({ toasts: [...get().toasts.slice(-3), { id, text, kind }] });
    setTimeout(() => set({ toasts: get().toasts.filter((x) => x.id !== id) }), 4000);
  },
  toastError: (code) => get().toast(errorText(String(code)), 'bad'),
}));
