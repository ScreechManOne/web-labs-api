// Тестові дані: node --env-file=.env prisma/seed.js (повторний запуск нічого не дублює)
import { prisma } from '../src/db.js';
import { hashPassword } from '../src/utils/password.js';

const password = await hashPassword('Password123');
const admin = await prisma.user.upsert({
  where: { email: 'admin@taskflow.local' },
  update: {},
  create: { email: 'admin@taskflow.local', name: 'Адміністратор', role: 'ADMIN', passwordHash: password },
});
const timur = await prisma.user.upsert({
  where: { email: 'timur@taskflow.local' },
  update: {},
  create: { email: 'timur@taskflow.local', name: 'Тимур Подзюбанчук', passwordHash: password, age: 19, phone: '+380501112233' },
});
if (await prisma.project.count()) {
  console.log('Seed: дані вже є, пропускаю');
  await prisma.$disconnect();
  process.exit(0);
}
const project = await prisma.project.create({
  data: {
    name: 'Курсова робота SpilnoDoc',
    description: 'План робіт над курсовою',
    ownerId: timur.id,
    members: { create: [{ userId: admin.id, role: 'VIEWER' }] },
  },
});
const tasks = [
  ['Аналіз предметної області', 'DONE', 'MEDIUM'],
  ['Проєктування БД', 'DONE', 'HIGH'],
  ['REST API документів', 'REVIEW', 'HIGH'],
  ['Алгоритм OT', 'IN_PROGRESS', 'URGENT'],
  ['Клієнт на React', 'IN_PROGRESS', 'MEDIUM'],
  ['Пояснювальна записка', 'TODO', 'HIGH'],
  ['Підготовка до захисту', 'TODO', 'LOW'],
];
const counters = {};
for (const [title, status, priority] of tasks) {
  counters[status] = (counters[status] ?? -1) + 1;
  await prisma.task.create({
    data: { title, status, priority, position: counters[status], projectId: project.id, creatorId: timur.id, assigneeId: timur.id, dueDate: new Date(Date.now() + counters[status] * 3 * 86400000) },
  });
}
console.log('Seed OK. Логіни: admin@taskflow.local / timur@taskflow.local, пароль Password123');
await prisma.$disconnect();
