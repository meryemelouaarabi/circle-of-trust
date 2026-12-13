import { FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { t } from '../i18n/darija';
import { request } from '../services/socket';
import { useGame } from '../store/gameStore';
import type { Session } from '../types';

function Form({ mode }: { mode: 'create' | 'join' }) {
  const [params] = useSearchParams();
  const [username, setUsername] = useState('');
  const [code, setCode] = useState((params.get('code') ?? '').toUpperCase());
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  const { setSession, toastError } = useGame();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const res = await request<Session>(mode === 'create' ? 'create_room' : 'join_room', { username, code });
      setSession({ code: res.code, playerId: res.playerId, token: res.token });
      nav(`/room/${res.code}`);
    } catch (err) { toastError(err); setBusy(false); }
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-5 px-4">
      <h1 className="text-3xl font-extrabold">{mode === 'create' ? t.createRoom : t.joinRoom}</h1>
      <form onSubmit={submit} className="panel space-y-4">
        <label className="block">
          <span className="mb-1 block text-sm text-mute">{t.username}</span>
          <input className="input" dir="auto" value={username} maxLength={16} placeholder={t.usernamePh} onChange={(e) => setUsername(e.target.value)} autoFocus required />
        </label>
        {mode === 'join' && (
          <label className="block">
            <span className="mb-1 block text-sm text-mute">{t.roomCode}</span>
            <input className="input text-center font-bold tracking-widest" dir="ltr" value={code} placeholder="CT-XXXXX" maxLength={8} onChange={(e) => setCode(e.target.value.toUpperCase())} required />
          </label>
        )}
        <button className="btn-primary w-full" disabled={busy || username.trim().length < 2}>{mode === 'create' ? t.create : t.join}</button>
      </form>
      <Link to="/" className="text-center text-sm text-mute hover:text-ink">{t.back}</Link>
    </main>
  );
}
export const CreateRoom = () => <Form mode="create" />;
export const JoinRoom = () => <Form mode="join" />;
