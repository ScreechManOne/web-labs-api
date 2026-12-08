import { prisma } from '../db.js';
import { forbidden, notFound } from '../utils/httpError.js';

/** Перевіряє, що користувач має доступ до проєкту; повертає його роль у проєкті. */
export async function requireProjectAccess(user, projectId, { write = false } = {}) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, ownerId: true, members: { where: { userId: user.id }, select: { role: true } } },
  });
  if (!project) throw notFound('Проєкт не знайдено');
  if (user.role === 'ADMIN') return 'OWNER';
  const role = project.ownerId === user.id ? 'OWNER' : project.members[0]?.role;
  if (!role) throw forbidden('Ви не є учасником проєкту');
  if (write && role === 'VIEWER') throw forbidden('Роль «читач» не дозволяє змінювати дані');
  return role;
}

export async function projectMemberIds(projectId) {
  const p = await prisma.project.findUnique({
    where: { id: projectId },
    select: { ownerId: true, members: { select: { userId: true } } },
  });
  return p ? [p.ownerId, ...p.members.map((m) => m.userId)] : [];
}
