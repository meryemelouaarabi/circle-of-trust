# دايرة الثقة — Circle of Trust

لعبة ويب متعددة اللاعبين فالوقت الحقيقي. **كل نصوص اللعبة بالدارجة المغربية (RTL).**
Stack : React + Vite + TypeScript + Tailwind + Framer Motion + Zustand · Node + Express + Socket.IO · Supabase (اختياري).

## Lancer en local
```bash
npm install                      # à la racine (workspaces)
cp .env.example backend/.env     # puis garder PORT / FRONTEND_URL (Supabase optionnel)
cp .env.example frontend/.env    # garder VITE_SERVER_URL=http://localhost:3001
npm run dev:backend              # terminal 1 → http://localhost:3001
npm run dev:frontend             # terminal 2 → http://localhost:5173
npm test                         # tests unitaires du Game Engine
npm run build                    # build prod backend + frontend
```
Ouvrir plusieurs onglets/navigateurs (≥ 3 joueurs) pour tester.

## Supabase (optionnel)
Sans clés, le serveur tourne en mémoire (l'état de jeu est de toute façon en mémoire, autorité unique).
Avec Supabase : exécuter `database/schema.sql` (RLS activé sans policy : seul le backend via `SERVICE_ROLE_KEY` accède aux données),
puis renseigner `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` dans `backend/.env`.

## Déploiement
Frontend → Vercel (`VITE_SERVER_URL` = URL HTTPS du backend). Backend → Render/Railway (`npm run build && npm start`, `FRONTEND_URL` = URL Vercel).
Les rooms sont en mémoire : une seule instance backend (pas de scaling horizontal sans adaptateur Redis).

## Architecture
- `backend/src/game-engine/` : règles du jeu (indépendant de Socket.IO via l'interface `Emitter`) + `views.ts` (vue personnalisée par joueur : le sélectionneur n'est jamais envoyé avant la révélation).
- `backend/src/socket/` : validation, rate-limit, ack/erreurs (codes uniquement). `frontend/src/i18n/darija.ts` : tous les textes.
- Docs : `docs/GAME_RULES.md`, `docs/API_DOCUMENTATION.md`.

## Hors périmètre MVP
Pages Settings et Game History dédiées (l'historique est affiché sur l'écran final), sélecteur de langue (jeu 100 % darija).
