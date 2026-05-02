import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { setIO } from '../lib/socket.js';

export function initSocket(server) {
  const io = new Server(server, {
    cors: {
      origin: [env.WEB_URL, env.OWNER_URL, env.ADMIN_URL],
      credentials: true,
    },
  });

  if (env.REDIS_URL) {
    const pubClient = createClient({ url: env.REDIS_URL });
    const subClient = pubClient.duplicate();
    Promise.all([pubClient.connect(), subClient.connect()]).then(() => {
      io.adapter(createAdapter(pubClient, subClient));
    });
  }

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));

    try {
      socket.data.user = jwt.verify(token, env.JWT_ACCESS_SECRET);
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const { user } = socket.data;
    socket.join(`user:${user.sub}`);

    if (user.role === 'OWNER') socket.join(`owner:${user.sub}`);
    if (user.role === 'ADMIN') socket.join('admin');

    socket.on('court:join', (courtId) => socket.join(`court:${courtId}`));
    socket.on('court:leave', (courtId) => socket.leave(`court:${courtId}`));
  });

  setIO(io);
  return io;
}
