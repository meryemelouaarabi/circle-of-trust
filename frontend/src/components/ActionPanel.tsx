import { useState } from 'react';
import { motion } from 'framer-motion';
import { t } from '../i18n/darija';
import { act } from '../services/actions';
import type { GameView } from '../types';

const nameOf = (v: GameView, id: string | null | undefined) => v.players.find((p) => p.id === id)?.username ?? '';

function Reveal({ v }: { v: GameView }) {
  const r = v.reveal!;
  const sel = nameOf(v, r.selectorId), tgt = nameOf(v, r.targetId), gs = nameOf(v, r.guessedId);
  const mine = r.targetId === v.me.id;
  return (
    <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
      className={`panel text-center ${r.correct ? 'border-ok/60' : 'border-danger/60'}`}>
      {mine && <p className={`mb-2 text-xl font-extrabold ${r.correct ? 'text-ok' : 'text-danger'}`}>{r.correct ? t.correct : r.guessedId ? t.wrong : t.timeUp}</p>}
      <p className="font-semibold">{t.revealWho(sel, tgt)}</p>
      <p className="mt-1 text-sm text-mute">{r.guessedId ? (r.correct ? t.guessedRight(tgt, gs) : t.guessedWrong(tgt, gs)) : t.noAnswer(tgt)}</p>
    </motion.div>
  );
}

function Choices({ v, label, cta, event, field }: { v: GameView; label: string; cta: string; event: string; field: string }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const list = v.players.filter((p) => v.choices.includes(p.id));
  const confirm = async () => {
    if (!picked || done) return;
    setDone(true);
    if (!(await act(event, { [field]: picked }))) setDone(false);
  };
  return (
    <div className="panel">
      <p className="mb-3 font-semibold">{label}</p>
      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {list.map((p) => (
          <button key={p.id} type="button" disabled={done} onClick={() => setPicked(p.id)}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-start transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-glow ${picked === p.id ? 'border-ok bg-ok/10' : 'border-white/10 bg-bg hover:border-glow'}`}>
            <span className="text-xl">{p.avatar}</span>
            <span dir="auto" className="truncate text-sm font-semibold">{p.username}</span>
          </button>
        ))}
      </div>
      <button type="button" className="btn-primary w-full" disabled={!picked || done} onClick={confirm}>{cta}</button>
    </div>
  );
}

export default function ActionPanel({ v }: { v: GameView }) {
  const key = `${v.roundNumber}-${v.phase}`;
  const tgtName = nameOf(v, v.bombTargetId);
  if (v.phase === 'reveal' && v.reveal) return <Reveal v={v} />;
  if (v.phase === 'idle') return <div className="panel text-center text-mute">{t.waitingPlayers}</div>;
  return (
    <div className="space-y-3">
      {!v.me.active && <div className="panel border-danger/40 text-center text-sm text-mute">{t.observer}</div>}
      {v.phase === 'selecting' && v.role === 'selector' && (
        <>
          <p className="panel border-glow/50 text-center font-semibold text-glow">{t.selectorMsg}</p>
          <Choices key={key} v={v} label={t.pickTarget} cta={t.confirmChoice} event="place_bomb" field="targetId" />
        </>
      )}
      {v.phase === 'selecting' && v.role !== 'selector' && <div className="panel text-center">{t.othersChoosing}</div>}
      {v.phase === 'guessing' && v.role === 'target' && (
        <>
          <p className="panel border-danger/50 text-center font-semibold text-danger">{t.targetMsg}</p>
          <Choices key={key} v={v} label={t.pickGuess} cta={t.confirmGuess} event="submit_guess" field="guessedId" />
        </>
      )}
      {v.phase === 'guessing' && v.role === 'selector' && <div className="panel text-center">{t.bombPlacedWait(tgtName)}</div>}
      {v.phase === 'guessing' && v.role === 'player' && <div className="panel text-center">{t.bombPlacedOther(tgtName)}</div>}
    </div>
  );
}
