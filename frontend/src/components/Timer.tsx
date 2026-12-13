import { t } from '../i18n/darija';

export default function Timer({ remaining, total }: { remaining: number; total: number }) {
  const pct = total > 0 ? Math.min(100, (remaining / total) * 100) : 0;
  const low = remaining <= 10;
  return (
    <div className="flex items-center gap-3" role="timer" aria-live="off">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10" dir="ltr">
        <div className={`h-full rounded-full transition-all duration-1000 ease-linear ${low ? 'bg-danger' : 'bg-glow'}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`w-12 text-center font-extrabold tabular-nums ${low ? 'text-danger' : ''}`}>{remaining}{t.seconds}</span>
    </div>
  );
}
