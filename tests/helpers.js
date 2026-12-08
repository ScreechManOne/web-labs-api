import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';

export const api = () => request(app);

export async function resetDb() {
  // Порядок важливий через зовнішні ключі
  await prisma.$transaction([
    prisma.event.deleteMany(),
    prisma.actionLog.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.file.deleteMany(),
    prisma.comment.deleteMany(),
    prisma.task.deleteMany(),
    prisma.projectMember.deleteMany(),
    prisma.project.deleteMany(),
    prisma.refreshToken.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

let n = 0;
export async function registerUser(overrides = {}) {
  n += 1;
  const body = { email: `user${n}_${Date.now()}@test.ua`, name: `User ${n}`, password: 'Password123', ...overrides };
  const res = await api().post('/api/auth/register').send(body);
  return { ...res.body, password: body.password, email: body.email };
}

export { prisma };
