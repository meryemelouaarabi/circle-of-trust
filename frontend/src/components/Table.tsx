import { motion } from 'framer-motion';
import { t } from '../i18n/darija';
import type { PublicPlayer } from '../types';

export const seat = (i: number, n: number, r: number) => {
  const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
  return { x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a) };
};

interface Props {
  players: PublicPlayer[];
  meId?: string;
  bombTargetId: string | null;
  selectable?: Set<string>;
  selectedId?: string | null;
  onPick?: (id: string) => void;
}

/** Table circulaire : disposition dynamique de 3 à 20 joueurs, bombe animée devant la cible. */
export default function Table({ players, meId, bombTargetId, selectable, selectedId, onPick }: Props) {
  const n = players.length;
  const compact = n > 9;
  const idx = players.findIndex((p) => p.id === bombTargetId);
  const bomb = idx >= 0 ? seat(idx, n, 25) : { x: 50, y: 50 };

  return (
    <div dir="ltr" className="relative mx-auto aspect-square w-full max-w-[560px]">
      <div className="absolute inset-[15%] rounded-full border border-glow/25 bg-bg2/40 shadow-glow" />
      <div className="absolute inset-[30%] rounded-full border border-white/5" />
      {players.map((p, i) => {
        const { x, y } = seat(i, n, 41);
        const can = selectable?.has(p.id);
        const sel = selectedId === p.id;
        const isTarget = bombTargetId === p.id;
        return (
          <button
            key={p.id}
            type="button"
            disabled={!can}
            onClick={() => can && onPick?.(p.id)}
            style={{ left: `${x}%`, top: `${y}%` }}
            className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-xl text-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-glow
              ${compact ? 'w-[52px] px-0.5 py-0.5' : 'w-[78px] px-1 py-1.5'}
              ${p.active ? 'bg-bg2 border' : 'bg-bg/60 border border-danger/40 opacity-60'}
              ${sel ? 'border-ok ring-2 ring-ok' : isTarget ? 'border-danger ring-2 ring-danger' : p.id === meId ? 'border-glow' : 'border-white/10'}
              ${can ? 'cursor-pointer hover:border-glow hover:-translate-y-[55%]' : 'cursor-default'}
              ${!p.connected && p.active ? 'opacity-50' : ''}`}
          >
            <span className={compact ? 'text-lg leading-none' : 'text-2xl leading-none'}>{p.active ? p.avatar : '💀'}</span>
            <span dir="auto" className={`w-full truncate font-semibold ${compact ? 'text-[10px]' : 'text-xs'} ${p.active ? '' : 'line-through text-mute'}`}>
              {p.username}
            </span>
            {!compact && !p.active && <span className="text-[10px] text-danger">{t.eliminated}</span>}
            {!compact && p.id === meId && p.active && <span className="text-[10px] text-glow">{t.you}</span>}
          </button>
        );
      })}
      <motion.div
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
        initial={false}
        animate={{ left: `${bomb.x}%`, top: `${bomb.y}%` }}
        transition={{ type: 'spring', stiffness: 110, damping: 13 }}
      >
        <motion.span
          className="block text-4xl drop-shadow-[0_0_14px_rgba(239,68,68,.7)] sm:text-5xl"
          animate={{ scale: [1, 1.12, 1] }}
          transition={{ repeat: Infinity, duration: 1.6 }}
          aria-label={t.bombHere}
        >
          💣
        </motion.span>
      </motion.div>
    </div>
  );
}
