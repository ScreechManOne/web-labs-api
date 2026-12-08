import crypto from 'node:crypto';
import { prisma } from '../db.js';
import { logAction } from '../middleware/actionLog.js';
import { broadcast } from '../services/realtime.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { getPagination, paginated } from '../utils/pagination.js';
import { hashPassword } from '../utils/password.js';
import { parseId, validate } from '../utils/validate.js';
import { publicUser } from './authController.js';

const SORTABLE = ['name', 'email', 'createdAt', 'role'];
const schema = {
  name: ['required', 'string', ['min', 2], ['max', 80]],
  email: ['required', 'email'],
  age: ['int'],
  phone: ['string'],
  role: [['oneOf', ['USER', 'MODERATOR', 'ADMIN']]],
};
const select = { id: true, email: true, name: true, role: true, age: true, phone: true, createdAt: true };

function checkExtra(data) {
  if (data.age != null && data.age < 18) throw badRequest('Помилка валідації', { age: 'Вік має бути не менше 18' });
  if (data.phone && !/^\+380\d{9}$/.test(data.phone)) {
    throw badRequest('Помилка валідації', { phone: 'Формат: +380XXXXXXXXX' });
  }
}

export async function list(req, res) {
  const pg = getPagination(req.query);
  const search = String(req.query.search || '').trim();
  const sortBy = SORTABLE.includes(req.query.sortBy) ? req.query.sortBy : 'createdAt';
  const order = req.query.order === 'asc' ? 'asc' : 'desc';
  const where = search
    ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { email: { contains: search, mode: 'insensitive' } }] }
    : {};
  if (req.query.role) where.role = req.query.role;
  const [data, total] = await prisma.$transaction([
    prisma.user.findMany({ where, select, orderBy: { [sortBy]: order }, skip: pg.skip, take: pg.limit }),
    prisma.user.count({ where }),
  ]);
  res.json(paginated(data, total, pg));
}

export async function getById(req, res) {
  const user = await prisma.user.findUnique({ where: { id: parseId(req.params.id) }, select });
  if (!user) throw notFound('Користувача не знайдено');
  res.json(user);
}

export async function create(req, res) {
  const data = validate(req.body, schema);
  checkExtra(data);
  // Адміністратор створює обліковий запис з тимчасовим паролем
  const tempPassword = crypto.randomBytes(9).toString('base64url');
  const user = await prisma.user.create({
    data: { ...data, email: data.email.toLowerCase(), role: data.role ?? 'USER', passwordHash: await hashPassword(tempPassword) },
    select,
  });
  logAction(req, 'user_create', 'User', user.id);
  await broadcast('users', 'users:changed', { action: 'created', id: user.id });
  res.status(201).json({ ...user, tempPassword });
}

export async function update(req, res) {
  const id = parseId(req.params.id);
  const data = validate(req.body, schema, { partial: true });
  checkExtra(data);
  if (data.email) data.email = data.email.toLowerCase();
  const user = await prisma.user.update({ where: { id }, data, select });
  logAction(req, 'user_update', 'User', id);
  await broadcast('users', 'users:changed', { action: 'updated', id });
  res.json(user);
}

export async function remove(req, res) {
  const id = parseId(req.params.id);
  await prisma.user.delete({ where: { id } });
  logAction(req, 'user_delete', 'User', id);
  await broadcast('users', 'users:changed', { action: 'deleted', id });
  res.status(204).end();
}

export { publicUser };
