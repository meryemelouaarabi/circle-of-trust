import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import Table from '../components/Table';
import { t } from '../i18n/darija';

const DEMO = ['يوسف', 'مريم', 'أمين', 'سلمى', 'هشام', 'ياسمين', 'كريم'].map((username, i) => ({
  id: String(i), username, avatar: ['🦊', '🐺', '🦉', '🐙', '🦄', '🐲', '🦅'][i], connected: true, active: true, ready: true, isHost: false,
}));

export default function Landing() {
  const [i, setI] = useState(0);
  useEffect(() => { const x = setInterval(() => setI((v) => (v + 3) % DEMO.length), 2200); return () => clearInterval(x); }, []);
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-6 px-4 py-8 text-center">
      <div className="w-full max-w-[340px]"><Table players={DEMO} bombTargetId={DEMO[i].id} /></div>
      <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-5xl font-extrabold tracking-tight sm:text-6xl">
        {t.brand}
        <span dir="ltr" className="mt-1 block text-base font-semibold text-glow">Circle of Trust</span>
      </motion.h1>
      <p className="max-w-md text-mute">{t.tagline}</p>
      <div className="flex w-full max-w-sm flex-col gap-3">
        <Link to="/create" className="btn-primary text-center">{t.createRoom}</Link>
        <Link to="/join" className="btn-ghost text-center">{t.joinRoom}</Link>
        <div className="flex gap-3">
          <Link to="/how-to-play" className="btn-ghost flex-1 text-center text-sm">{t.howToPlay}</Link>
          <Link to="/about" className="btn-ghost flex-1 text-center text-sm">{t.about}</Link>
        </div>
      </div>
    </main>
  );
}
