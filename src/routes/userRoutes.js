import { Router } from 'express';
import * as c from '../controllers/userController.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';

const router = Router();
router.use(authenticate);

/**
 * @openapi
 * /users:
 *   get:
 *     tags: [Users]
 *     security: [{ bearerAuth: [] }]
 *     summary: Список користувачів (пошук, фільтр за роллю, сортування, пагінація)
 *     parameters:
 *       - { in: query, name: search, schema: { type: string } }
 *       - { in: query, name: role, schema: { type: string, enum: [USER, MODERATOR, ADMIN] } }
 *       - { in: query, name: sortBy, schema: { type: string, enum: [name, email, createdAt, role] } }
 *       - { in: query, name: order, schema: { type: string, enum: [asc, desc] } }
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10, maximum: 100 } }
 *     responses:
 *       200: { description: "{ data: User[], pagination }" }
 *   post:
 *     tags: [Users]
 *     security: [{ bearerAuth: [] }]
 *     summary: Створити користувача (ADMIN). Повертає тимчасовий пароль
 *     requestBody:
 *       content: { application/json: { schema: { type: object, properties: { name: { type: string }, email: { type: string }, age: { type: integer, minimum: 18 }, phone: { type: string, example: '+380501234567' }, role: { type: string } } } } }
 *     responses:
 *       201: { description: Створено }
 *       403: { description: Недостатньо прав }
 */
router.get('/', c.list);
router.post('/', authorize('ADMIN'), c.create);

/**
 * @openapi
 * /users/{id}:
 *   get:
 *     tags: [Users]
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ in: path, name: id, required: true, schema: { type: integer } }]
 *     responses: { 200: { description: Користувач }, 404: { description: Не знайдено } }
 *   put:
 *     tags: [Users]
 *     security: [{ bearerAuth: [] }]
 *     summary: Оновити (ADMIN, MODERATOR)
 *     parameters: [{ in: path, name: id, required: true, schema: { type: integer } }]
 *     responses: { 200: { description: Оновлено } }
 *   delete:
 *     tags: [Users]
 *     security: [{ bearerAuth: [] }]
 *     summary: Видалити (ADMIN)
 *     parameters: [{ in: path, name: id, required: true, schema: { type: integer } }]
 *     responses: { 204: { description: Видалено } }
 */
router.get('/:id', c.getById);
router.put('/:id', authorize('ADMIN', 'MODERATOR'), c.update);
router.delete('/:id', authorize('ADMIN'), c.remove);

export default router;
