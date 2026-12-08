import { Router } from 'express';
import * as p from '../controllers/projectController.js';
import * as t from '../controllers/taskController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

/**
 * @openapi
 * /projects:
 *   get:
 *     tags: [Projects]
 *     security: [{ bearerAuth: [] }]
 *     summary: Проєкти, доступні користувачу
 *     parameters:
 *       - { in: query, name: search, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer } }
 *       - { in: query, name: limit, schema: { type: integer } }
 *     responses: { 200: { description: "{ data, pagination }" } }
 *   post:
 *     tags: [Projects]
 *     security: [{ bearerAuth: [] }]
 *     summary: Створити проєкт
 *     requestBody: { content: { application/json: { schema: { type: object, properties: { name: { type: string }, description: { type: string } } } } } }
 *     responses: { 201: { description: Створено } }
 */
router.get('/', p.list);
router.post('/', p.create);

/**
 * @openapi
 * /projects/{id}:
 *   get: { tags: [Projects], security: [{ bearerAuth: [] }], parameters: [{ in: path, name: id, required: true, schema: { type: integer } }], responses: { 200: { description: Проєкт з учасниками }, 403: { description: Не учасник } } }
 *   put: { tags: [Projects], security: [{ bearerAuth: [] }], parameters: [{ in: path, name: id, required: true, schema: { type: integer } }], responses: { 200: { description: Оновлено } } }
 *   delete: { tags: [Projects], security: [{ bearerAuth: [] }], summary: Лише власник, parameters: [{ in: path, name: id, required: true, schema: { type: integer } }], responses: { 204: { description: Видалено } } }
 * /projects/{id}/members:
 *   post:
 *     tags: [Projects]
 *     security: [{ bearerAuth: [] }]
 *     summary: Додати учасника за email (надсилає сповіщення PROJECT_INVITE)
 *     parameters: [{ in: path, name: id, required: true, schema: { type: integer } }]
 *     requestBody: { content: { application/json: { schema: { type: object, properties: { email: { type: string }, role: { type: string, enum: [MEMBER, VIEWER] } } } } } }
 *     responses: { 201: { description: Додано } }
 */
router.get('/:id', p.getById);
router.put('/:id', p.update);
router.delete('/:id', p.remove);
router.post('/:id/members', p.addMember);

/**
 * @openapi
 * /projects/{projectId}/tasks:
 *   get:
 *     tags: [Tasks]
 *     security: [{ bearerAuth: [] }]
 *     summary: Задачі проєкту — пошук, фільтри, сортування, пагінація або курсор (?cursor=id) для нескінченної прокрутки
 *     parameters:
 *       - { in: path, name: projectId, required: true, schema: { type: integer } }
 *       - { in: query, name: search, schema: { type: string } }
 *       - { in: query, name: status, schema: { type: string, enum: [TODO, IN_PROGRESS, REVIEW, DONE] } }
 *       - { in: query, name: priority, schema: { type: string, enum: [LOW, MEDIUM, HIGH, URGENT] } }
 *       - { in: query, name: assigneeId, schema: { type: integer } }
 *       - { in: query, name: dueFrom, schema: { type: string, format: date } }
 *       - { in: query, name: dueTo, schema: { type: string, format: date } }
 *       - { in: query, name: sortBy, schema: { type: string, enum: [createdAt, dueDate, priority, title, position] } }
 *       - { in: query, name: cursor, schema: { type: integer } }
 *     responses: { 200: { description: "{ data: Task[], pagination } або { data, nextCursor }" } }
 *   post:
 *     tags: [Tasks]
 *     security: [{ bearerAuth: [] }]
 *     summary: Створити задачу (подія task:created, сповіщення виконавцю)
 *     parameters: [{ in: path, name: projectId, required: true, schema: { type: integer } }]
 *     requestBody: { content: { application/json: { schema: { $ref: '#/components/schemas/Task' } } } }
 *     responses: { 201: { description: Створено }, 403: { description: Роль «читач» } }
 */
router.get('/:projectId/tasks', t.list);
router.post('/:projectId/tasks', t.create);

export default router;
