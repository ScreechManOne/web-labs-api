import { prisma } from '../db.js';
import { notFound } from '../utils/httpError.js';
import { getPagination, paginated } from '../utils/pagination.js';
import { parseId } from '../utils/validate.js';

export async function list(req, res) {
  const pg = getPagination(req.query);
  const where = { userId: req.user.id, ...(req.query.unread === 'true' && { readAt: null }) };
  const [data, total, unread] = await prisma.$transaction([
    prisma.notification.findMany({ where, orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }], skip: pg.skip, take: pg.limit }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId: req.user.id, readAt: null } }),
  ]);
  res.json({ ...paginated(data, total, pg), unread });
}

export async function markRead(req, res) {
  const { count } = await prisma.notification.updateMany({
    where: { id: parseId(req.params.id), userId: req.user.id },
    data: { readAt: new Date() },
  });
  if (!count) throw notFound();
  res.status(204).end();
}

export async function markAllRead(req, res) {
  await prisma.notification.updateMany({ where: { userId: req.user.id, readAt: null }, data: { readAt: new Date() } });
  res.status(204).end();
}

export async function remove(req, res) {
  const { count } = await prisma.notification.deleteMany({ where: { id: parseId(req.params.id), userId: req.user.id } });
  if (!count) throw notFound();
  res.status(204).end();
}
