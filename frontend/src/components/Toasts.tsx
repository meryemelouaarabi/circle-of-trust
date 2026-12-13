import { AnimatePresence, motion } from 'framer-motion';
import { t } from '../i18n/darija';
import { useGame } from '../store/gameStore';

export default function Toasts() {
  const toasts = useGame((s) => s.toasts);
  const connected = useGame((s) => s.connected);
  return (
    <>
      {!connected && <div className="fixed inset-x-0 top-0 z-50 bg-danger/90 py-1 text-center text-sm font-semibold">{t.offline}</div>}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex flex-col items-center gap-2 px-4" aria-live="polite">
        <AnimatePresence>
          {toasts.map((x) => (
            <motion.div key={x.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className={`rounded-xl border px-4 py-2 text-sm shadow-lg ${x.kind === 'bad' ? 'border-danger/50 bg-bg2 text-danger' : x.kind === 'ok' ? 'border-ok/50 bg-bg2 text-ok' : 'border-white/10 bg-bg2'}`}>
              {x.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}
