import { prisma } from '../db.js';
import { cached } from '../services/cache.js';

/** Статистика задач за статусами та пріоритетами (для графіка на дашборді); кешується на 60 с. */
export async function overview(req, res) {
  const key = `stats:${req.user.role === 'ADMIN' ? 'all' : req.user.id}`;
  const data = await cached(key, 60_000, async () => {
    const where =
      req.user.role === 'ADMIN'
        ? {}
        : { project: { OR: [{ ownerId: req.user.id }, { members: { some: { userId: req.user.id } } }] } };
    const [byStatus, byPriority, users, projects] = await Promise.all([
      prisma.task.groupBy({ by: ['status'], where, _count: { _all: true } }),
      prisma.task.groupBy({ by: ['priority'], where, _count: { _all: true } }),
      prisma.user.count(),
      prisma.project.count(),
    ]);
    return {
      byStatus: byStatus.map((s) => ({ status: s.status, count: s._count._all })),
      byPriority: byPriority.map((p) => ({ priority: p.priority, count: p._count._all })),
      users,
      projects,
    };
  });
  res.json(data);
}
