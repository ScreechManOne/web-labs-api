import { Router } from 'express';
import * as c from '../controllers/notificationController.js';
import * as s from '../controllers/statsController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

/**
 * @openapi
 * /notifications:
 *   get:
 *     tags: [Notifications]
 *     security: [{ bearerAuth: [] }]
 *     summary: Сповіщення користувача (?unread=true), відсортовані за пріоритетом
 *     responses: { 200: { description: "{ data, pagination, unread }" } }
 * /notifications/read-all:
 *   post: { tags: [Notifications], security: [{ bearerAuth: [] }], responses: { 204: { description: Усі прочитані } } }
 * /notifications/{id}/read:
 *   post: { tags: [Notifications], security: [{ bearerAuth: [] }], parameters: [{ in: path, name: id, required: true, schema: { type: integer } }], responses: { 204: { description: Позначено прочитаним } } }
 * /notifications/{id}:
 *   delete: { tags: [Notifications], security: [{ bearerAuth: [] }], parameters: [{ in: path, name: id, required: true, schema: { type: integer } }], responses: { 204: { description: Видалено } } }
 * /stats:
 *   get: { tags: [Stats], security: [{ bearerAuth: [] }], summary: "Статистика задач за статусами/пріоритетами (кеш 60 с)", responses: { 200: { description: OK } } }
 */
router.get('/notifications', c.list);
router.post('/notifications/read-all', c.markAllRead);
router.post('/notifications/:id/read', c.markRead);
router.delete('/notifications/:id', c.remove);
router.get('/stats', s.overview);

export default router;
