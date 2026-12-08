import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as c from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
// Обмеження спроб входу/реєстрації: 10 запитів за 15 хвилин з однієї IP
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false, skip: () => process.env.NODE_ENV === 'test' });

/**
 * @openapi
 * /auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Реєстрація користувача
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, name, password]
 *             properties:
 *               email: { type: string, example: timur@example.com }
 *               name: { type: string, example: Тимур }
 *               password: { type: string, minLength: 8, example: secret123 }
 *     responses:
 *       201: { description: "Користувач і пара токенів (accessToken, refreshToken)" }
 *       400: { description: Помилка валідації, content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } } }
 *       409: { description: Email уже зайнятий }
 */
router.post('/register', authLimiter, c.register);

/**
 * @openapi
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Вхід
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties: { email: { type: string }, password: { type: string } }
 *     responses:
 *       200: { description: Користувач і пара токенів }
 *       401: { description: Неправильний email або пароль }
 *       429: { description: Забагато спроб }
 */
router.post('/login', authLimiter, c.login);

/**
 * @openapi
 * /auth/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Ротація refresh-токена
 *     description: Старий refresh-токен відкликається. Повторне використання відкликаного токена відкликає всі токени користувача.
 *     requestBody:
 *       content: { application/json: { schema: { type: object, properties: { refreshToken: { type: string } } } } }
 *     responses:
 *       200: { description: Нова пара токенів }
 *       401: { description: "Токен недійсний, прострочений або вже використаний" }
 */
router.post('/refresh', c.refresh);

/**
 * @openapi
 * /auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Вихід (відкликання refresh-токена)
 *     responses:
 *       204: { description: Токен відкликано }
 */
router.post('/logout', c.logout);

/**
 * @openapi
 * /auth/me:
 *   get:
 *     tags: [Auth]
 *     security: [{ bearerAuth: [] }]
 *     summary: Поточний користувач
 *     responses:
 *       200: { description: Дані користувача, content: { application/json: { schema: { $ref: '#/components/schemas/User' } } } }
 *       401: { description: Не автентифіковано }
 */
router.get('/me', authenticate, c.me);

/**
 * @openapi
 * /auth/change-password:
 *   post:
 *     tags: [Auth]
 *     security: [{ bearerAuth: [] }]
 *     summary: Зміна пароля (відкликає всі refresh-токени)
 *     requestBody:
 *       content: { application/json: { schema: { type: object, properties: { currentPassword: { type: string }, newPassword: { type: string } } } } }
 *     responses:
 *       204: { description: Пароль змінено }
 *       400: { description: Поточний пароль неправильний }
 */
router.post('/change-password', authenticate, c.changePassword);

export default router;
