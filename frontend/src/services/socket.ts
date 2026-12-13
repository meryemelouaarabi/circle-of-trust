import { io } from 'socket.io-client';

export const socket = io(import.meta.env.VITE_SERVER_URL ?? 'http://localhost:3001', {
  autoConnect: false,
  transports: ['websocket', 'polling'],
});

/** Émet un évènement avec ack ; rejette avec le code d'erreur du serveur. */
export function request<T = Record<string, unknown>>(event: string, payload: object = {}): Promise<T> {
  return new Promise((resolve, reject) => {
    socket.timeout(8000).emit(event, payload, (err: Error | null, res: { ok: boolean; error?: string }) => {
      if (err) return reject('TIMEOUT');
      if (!res?.ok) return reject(res?.error ?? 'BAD_PAYLOAD');
      resolve(res as T);
    });
  });
}
