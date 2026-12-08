import { Router } from 'express';
import * as c from '../controllers/commentController.js';
import * as t from '../controllers/taskController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

/**
 * @openapi
 * /tasks/{id}:
 *   get: { tags: [Tasks], security: [{ bearerAuth: [] }], parameters: [{ in: path, name: id, required: true, schema: { type: integer } }], responses: { 200: { description: Задача з файлами } } }
 *   put: { tags: [Tasks], security: [{ bearerAuth: [] }], summary: "Оновити (подія task:updated)", parameters: [{ in: path, name: id, required: true, schema: { type: integer } }], responses: { 200: { description: Оновлено } } }
 *   delete: { tags: [Tasks], security: [{ bearerAuth: [] }], parameters: [{ in: path, name: id, required: true, schema: { type: integer } }], responses: { 204: { description: Видалено } } }
 * /tasks/{id}/move:
 *   patch:
 *     tags: [Tasks]
 *     security: [{ bearerAuth: [] }]
 *     summary: Перемістити на дошці (drag and drop)
 *     parameters: [{ in: path, name: id, required: true, schema: { type: integer } }]
 *     requestBody: { content: { application/json: { schema: { type: object, properties: { status: { type: string }, position: { type: integer } } } } } }
 *     responses: { 200: { description: Переміщено (подія task:moved) } }
 * /tasks/{taskId}/comments:
 *   get: { tags: [Comments], security: [{ bearerAuth: [] }], parameters: [{ in: path, name: taskId, required: true, schema: { type: integer } }], responses: { 200: { description: Коментарі } } }
 *   post: { tags: [Comments], security: [{ bearerAuth: [] }], summary: "Додати коментар (подія comment:created, сповіщення COMMENT_ADDED)", parameters: [{ in: path, name: taskId, required: true, schema: { type: integer } }], responses: { 201: { description: Створено } } }
 */
router.get('/:id', t.getById);
router.put('/:id', t.update);
router.patch('/:id/move', t.move);
router.delete('/:id', t.remove);
router.get('/:taskId/comments', c.list);
router.post('/:taskId/comments', c.create);

export default router;
