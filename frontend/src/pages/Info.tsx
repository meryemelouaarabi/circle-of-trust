import { Link } from 'react-router-dom';
import { t } from '../i18n/darija';

export function HowToPlay() {
  return (
    <main className="mx-auto min-h-screen max-w-xl px-4 py-10">
      <h1 className="mb-6 text-3xl font-extrabold">{t.howTitle}</h1>
      <ol className="space-y-3">
        {t.howSteps.map((s, i) => (
          <li key={i} className="panel flex gap-3"><span className="font-extrabold text-glow">{i + 1}</span><span>{s}</span></li>
        ))}
      </ol>
      <p className="mt-6 text-mute">{t.howTips}</p>
      <Link to="/" className="btn-ghost mt-8 inline-block">{t.home}</Link>
    </main>
  );
}

export function About() {
  return (
    <main className="mx-auto min-h-screen max-w-xl px-4 py-10">
      <h1 className="mb-4 text-3xl font-extrabold">{t.about}</h1>
      <p className="panel leading-8">{t.aboutText}</p>
      <Link to="/" className="btn-ghost mt-8 inline-block">{t.home}</Link>
    </main>
  );
}
