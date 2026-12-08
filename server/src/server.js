import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from './config/env.js';
import { connectDatabase } from './db/supabaseClient.js';
import { createApp, isOriginAllowed } from './app.js';
import { setSocketIO } from './services/notificationService.js';
import { ensureDemoSeed } from './seed/seedDemo.js';

async function bootstrap() {
  await connectDatabase();

  if (env.seedDemoData && env.nodeEnv !== 'production') {
    await ensureDemoSeed();
  }

  const app = createApp();
  const server = http.createServer(app);

  const io = new SocketIOServer(server, {
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) return callback(null, true);
        return callback(new Error('Socket.IO CORS origin not allowed'));
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next();
    try {
      const payload = jwt.verify(token, env.jwtSecret);
      socket.userId = payload.sub;
    } catch {
      // Allow anonymous read-only emergency stream without personal notifications
    }
    next();
  });

  io.on('connection', (socket) => {
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
    }
  });

  setSocketIO(io);

  server.listen(env.port, () => {
    console.log(`[Server] BloodConnect API listening on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[Fatal] Failed to start server:', err);
  process.exit(1);
});
