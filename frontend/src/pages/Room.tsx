import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useParams } from 'react-router-dom';
import ActionPanel from '../components/ActionPanel';
import Table from '../components/Table';
import Timer from '../components/Timer';
import { t } from '../i18n/darija';
import { act } from '../services/actions';
import { useGame } from '../store/gameStore';
import type { GameView } from '../types';

function useLeave() {
  const nav = useNavigate();
  const setSession = useGame((s) => s.setSession);
  return async () => { await act('leave_room'); setSession(null); nav('/'); };
}

function Lobby({ v }: { v: GameView }) {
  const leave = useLeave();
  const toast = useGame((s) => s.toast);
  const isHost = v.me.id === v.hostId;
  const enough = v.players.length >= v.minPlayers;
  const allReady = v.players.every((p) => p.ready);
  const copy = async (text: string, msg: string) => { try { await navigator.clipboard.writeText(text); toast(msg, 'ok'); } catch { toast(text); } };
  const hint = !enough ? t.needPlayers(v.minPlayers) : !allReady ? t.waitReady : isHost ? t.everyoneReady : t.waitHost;

  return (
    <main className="mx-auto min-h-screen max-w-2xl space-y-4 px-4 py-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">{t.lobby}</h1>
        <button className="btn-ghost py-2 text-sm" onClick={leave}>{t.leave}</button>
      </header>
      <div className="panel text-center">
        <p className="text-sm text-mute">{t.roomCode}</p>
        <p dir="ltr" className="my-1 text-4xl font-extrabold tracking-widest text-glow">{v.code}</p>
        <div className="flex justify-center gap-2">
          <button className="btn-ghost py-2 text-sm" onClick={() => copy(v.code, t.copied)}>{t.copy}</button>
          <button className="btn-ghost py-2 text-sm" onClick={() => copy(`${location.origin}/join?code=${v.code}`, t.copiedLink)}>{t.copyLink}</button>
        </div>
      </div>
      <section className="panel">
        <h2 className="mb-3 font-semibold">{t.players} ({v.players.length}/20)</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {v.players.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-bg px-3 py-2">
              <span className="text-2xl">{p.avatar}</span>
              <span className="min-w-0 flex-1">
                <span dir="auto" className="block truncate font-semibold">{p.username}{p.id === v.me.id && <em className="ms-1 text-xs not-italic text-glow">({t.you})</em>}</span>
                {p.isHost && <span className="text-xs text-mute">{t.host}</span>}
              </span>
              {!p.connected && <span className="text-xs text-danger">●</span>}
              <span className={`text-xs font-semibold ${p.ready ? 'text-ok' : 'text-mute'}`}>{p.ready ? t.ready : t.notReady}</span>
            </li>
          ))}
        </ul>
      </section>
      <p className="text-center text-sm text-mute">{hint}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        {!isHost && (
          <button className="btn-ghost flex-1" onClick={() => act('player_ready', { ready: !v.me.ready })}>{v.me.ready ? t.cancelReady : t.imReady}</button>
        )}
        {isHost && <button className="btn-primary flex-1" disabled={!enough || !allReady} onClick={() => act('start_game')}>{t.startGame}</button>}
      </div>
    </main>
  );
}

function GameTable({ v }: { v: GameView }) {
  const remaining = useGame((s) => s.remaining);
  const leave = useLeave();
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => setSelected(null), [v.roundNumber, v.phase]);
  const selectable = new Set(v.choices);

  return (
    <main className="mx-auto min-h-screen max-w-2xl space-y-3 px-3 py-4">
      <header className="flex items-center justify-between gap-2 text-sm">
        <span className="panel py-1.5">{t.round} <b>{v.roundNumber}</b></span>
        <span className="panel py-1.5">{t.remaining} <b>{v.activeCount}</b> / {v.players.length}</span>
        <button className="btn-ghost px-3 py-1.5 text-sm" onClick={leave}>{t.leave}</button>
      </header>
      {(v.phase === 'selecting' || v.phase === 'guessing') && <Timer remaining={remaining} total={v.phaseSeconds} />}
      <Table players={v.players} meId={v.me.id} bombTargetId={v.bombTargetId} selectable={selectable} selectedId={selected} onPick={setSelected} />
      <ActionPanel v={v} />
    </main>
  );
}

function Winner({ v }: { v: GameView }) {
  const leave = useLeave();
  const w = v.players.find((p) => p.id === v.winnerId);
  const name = (id: string | null) => v.players.find((p) => p.id === id)?.username ?? '—';
  const isHost = v.me.id === v.hostId;
  return (
    <main className="mx-auto min-h-screen max-w-xl space-y-5 px-4 py-8 text-center">
      <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring' }}>
        <div className="text-7xl">{w ? w.avatar : '🏳️'}</div>
        <p className="mt-2 text-sm text-glow">👑 {t.winner}</p>
        <h1 dir="auto" className="text-4xl font-extrabold">{w?.username ?? '—'}</h1>
        <p className="text-mute">{t.winnerSub}</p>
      </motion.div>
      <p className="panel">{t.roundsPlayed}: <b>{v.roundNumber}</b></p>
      <section className="panel text-start">
        <h2 className="mb-2 font-semibold">{t.finalRanking}</h2>
        <ol className="space-y-1">
          {v.standings.map((s) => (
            <li key={s.id} className="flex items-center gap-3"><span className="w-6 font-extrabold text-glow">{s.rank}</span><span>{s.avatar}</span><span dir="auto">{s.username}</span></li>
          ))}
        </ol>
      </section>
      <section className="panel text-start">
        <h2 className="mb-2 font-semibold">{t.history}</h2>
        <ul className="space-y-1 text-sm text-mute">
          {v.history.map((h, i) => (
            <li key={i}><b className="text-ink">{h.round}.</b> {t.revealWho(name(h.selectorId), name(h.targetId))} — <span className={h.correct ? 'text-ok' : 'text-danger'}>{h.correct ? '✔' : '✘'}</span></li>
          ))}
        </ul>
      </section>
      <div className="flex flex-col gap-2 sm:flex-row">
        {isHost ? <button className="btn-primary flex-1" onClick={() => act('play_again')}>{t.playAgain}</button> : <p className="flex-1 self-center text-sm text-mute">{t.waitHostAgain}</p>}
        <button className="btn-ghost flex-1" onClick={leave}>{t.returnHome}</button>
      </div>
    </main>
  );
}

export default function Room() {
  const { code } = useParams();
  const nav = useNavigate();
  const { session, view } = useGame();
  useEffect(() => { if (!session || session.code !== code) nav(`/join?code=${code ?? ''}`, { replace: true }); }, [session, code, nav]);
  if (!view) return <p className="p-10 text-center text-mute">{t.loading}</p>;
  if (view.status === 'lobby') return <Lobby v={view} />;
  if (view.status === 'playing') return <GameTable v={view} />;
  return <Winner v={view} />;
}
