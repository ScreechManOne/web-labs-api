import { prisma } from '../db.js';
import { getIo } from './realtime.js';

/** Створює сповіщення в БД і доставляє його в особисту кімнату користувача user:<id>. */
export async function notify(userId, { type, title, body = null, priority = 'NORMAL', data = null }) {
  const n = await prisma.notification.create({ data: { userId, type, title, body, priority, data } });
  getIo()?.to(`user:${userId}`).emit('notification', n);
  return n;
}

/** Пакетне надсилання (batch) — одне сповіщення багатьом користувачам. */
export async function notifyMany(userIds, payload) {
  const unique = [...new Set(userIds)].filter(Boolean);
  return Promise.all(unique.map((id) => notify(id, payload)));
}
