import { prisma } from '../db.js';
import { logAction } from '../middleware/actionLog.js';
import { badRequest, conflict, unauthorized } from '../utils/httpError.js';
import { sha256, signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { validate } from '../utils/validate.js';

export const publicUser = ({ passwordHash: _p, ...u }) => u;

async function issueTokens(user) {
  const accessToken = signAccessToken(user);
  const { token, jti, expiresAt } = signRefreshToken(user);
  await prisma.refreshToken.create({ data: { tokenHash: sha256(token), jti, userId: user.id, expiresAt } });
  return { accessToken, refreshToken: token };
}

export async function register(req, res) {
  const data = validate(req.body, {
    email: ['required', 'email'],
    name: ['required', 'string', ['min', 2], ['max', 80]],
    password: ['required', 'string', ['min', 8], ['max', 128]],
  });
  const exists = await prisma.user.findUnique({ where: { email: data.email.toLowerCase() } });
  if (exists) throw conflict('Користувач з таким email вже існує');
  const user = await prisma.user.create({
    data: { email: data.email.toLowerCase(), name: data.name, passwordHash: await hashPassword(data.password) },
  });
  req.user = user;
  logAction(req, 'register', 'User', user.id);
  res.status(201).json({ user: publicUser(user), ...(await issueTokens(user)) });
}

export async function login(req, res) {
  const { email, password } = validate(req.body, { email: ['required', 'email'], password: ['required', 'string'] });
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  // Однакова відповідь для неправильного email і пароля
  if (!user || !(await verifyPassword(user.passwordHash, password))) throw unauthorized('Неправильний email або пароль');
  req.user = user;
  logAction(req, 'login', 'User', user.id);
  res.json({ user: publicUser(user), ...(await issueTokens(user)) });
}

export async function refresh(req, res) {
  const token = req.body?.refreshToken;
  if (!token) throw badRequest('refreshToken обов\'язковий');
  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    throw unauthorized('Недійсний refresh-токен');
  }
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!stored || stored.jti !== payload.jti) throw unauthorized('Недійсний refresh-токен');
  if (stored.revokedAt) {
    // Повторне використання вже ротованого токена — можлива крадіжка: відкликаємо всі токени користувача
    await prisma.refreshToken.updateMany({ where: { userId: stored.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    throw unauthorized('Refresh-токен уже використано. Увійдіть знову');
  }
  if (stored.expiresAt < new Date()) throw unauthorized('Refresh-токен прострочено');
  await prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
  const user = await prisma.user.findUnique({ where: { id: stored.userId } });
  if (!user) throw unauthorized();
  res.json(await issueTokens(user));
}

export async function logout(req, res) {
  const token = req.body?.refreshToken;
  if (token) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  res.status(204).end();
}

export async function me(req, res) {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user) throw unauthorized();
  res.json(publicUser(user));
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = validate(req.body, {
    currentPassword: ['required', 'string'],
    newPassword: ['required', 'string', ['min', 8], ['max', 128]],
  });
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!(await verifyPassword(user.passwordHash, currentPassword))) throw badRequest('Поточний пароль неправильний');
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(newPassword) } }),
    prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  logAction(req, 'change_password', 'User', user.id);
  res.status(204).end();
}
