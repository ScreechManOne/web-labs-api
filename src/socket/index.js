import { Server } from 'socket.io';
import { prisma } from '../db.js';
import { requireProjectAccess } from '../services/access.js';
import { missedEvents, setIo } from '../services/realtime.js';
import { verifyAccessToken } from '../utils/jwt.js';

// Онлайн-статус: userId -> кількість активних з'єднань (кілька вкладок)
const online = new Map();

// Простий rate limit подій: не більше 30 подій за 10 с на з'єднання
function rateLimited(socket) {
  const now = Date.now();
  socket.data.window ??= { start: now, count: 0 };
  if (now - socket.data.window.start > 10_000) socket.data.window = { start: now, count: 0 };
  socket.data.window.count += 1;
  return socket.data.window.count > 30;
}

export function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true },
    connectionStateRecovery: { maxDisconnectionDuration: 2 * 60 * 1000 },
  });

  // Автентифікація під час handshake: socket.handshake.auth.token
  io.use((socket, next) => {
    try {
      const payload = verifyAccessToken(socket.handshake.auth?.token);
      socket.data.user = { id: payload.sub, role: payload.role, name: payload.name };
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    socket.join(`user:${user.id}`);
    socket.join('users');

    const count = (online.get(user.id) || 0) + 1;
    online.set(user.id, count);
    if (count === 1) io.emit('user:online', { userId: user.id });
    socket.emit('users:online', [...online.keys()]);

    socket.use(([event], next) => {
      if (rateLimited(socket)) {
        socket.emit('error:event', { event, message: 'Забагато подій, спробуйте пізніше' });
        return;
      }
      next();
    });

    // Приєднання до кімнати проєкту з перевіркою прав і підтвердженням (ack)
    socket.on('room:join', async ({ projectId } = {}, ack) => {
      try {
        await requireProjectAccess(user, Number(projectId));
        socket.join(`project:${projectId}`);
        ack?.({ ok: true, room: `project:${projectId}` });
      } catch (err) {
        ack?.({ ok: false, error: err.message });
        socket.emit('error:event', { event: 'room:join', message: err.message });
      }
    });

    socket.on('room:leave', ({ projectId } = {}, ack) => {
      socket.leave(`project:${projectId}`);
      ack?.({ ok: true });
    });

    // Відновлення пропущених подій після перепідключення
    socket.on('events:sync', async ({ lastSeq = 0 } = {}, ack) => {
      try {
        const rooms = [...socket.rooms].filter((r) => r !== socket.id);
        const events = await missedEvents(rooms, Number(lastSeq));
        ack?.({ ok: true, events });
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('notifications:unread', async (_payload, ack) => {
      const unread = await prisma.notification.count({ where: { userId: user.id, readAt: null } });
      ack?.({ unread });
    });

    socket.on('disconnect', () => {
      const left = (online.get(user.id) || 1) - 1;
      if (left <= 0) {
        online.delete(user.id);
        io.emit('user:offline', { userId: user.id });
      } else online.set(user.id, left);
    });
  });

  setIo(io);
  return io;
}

export const onlineUserIds = () => [...online.keys()];
