import { createServer } from 'node:http';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { Server } from 'socket.io';
import { env } from './config/env.js';
import { GameEngine } from './game-engine/GameEngine.js';
import { healthRouter } from './routes/health.js';
import { NoopPersistence, SupabasePersistence } from './services/persistence.js';
import { createEmitter, registerSocket } from './socket/registerSocket.js';

const app = express();
app.use(helmet());
app.use(cors({ origin: env.frontendUrl.split(',') }));
app.use(healthRouter);

const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: env.frontendUrl.split(','), methods: ['GET', 'POST'] } });

const persistence = env.supabaseUrl && env.supabaseServiceKey
  ? new SupabasePersistence(env.supabaseUrl, env.supabaseServiceKey)
  : new NoopPersistence();
console.log(persistence instanceof SupabasePersistence ? '[db] Supabase activé' : '[db] Supabase non configuré (mode mémoire)');

const engine = new GameEngine(createEmitter(io), persistence);
registerSocket(io, engine);

httpServer.listen(env.port, () => console.log(`[server] http://localhost:${env.port}`));

const stop = () => { engine.shutdown(); io.close(); httpServer.close(() => process.exit(0)); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e));
