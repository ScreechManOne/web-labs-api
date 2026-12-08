import { prisma } from '../db.js';

/** Журнал дій користувачів (рівень 3 ЛР2). Не блокує відповідь при помилці запису. */
export function logAction(req, action, entity, entityId) {
  prisma.actionLog
    .create({ data: { userId: req.user?.id ?? null, action, entity, entityId, ip: req.ip } })
    .catch((err) => console.error('actionLog:', err.message));
}
