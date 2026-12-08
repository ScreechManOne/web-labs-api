import { Router } from 'express';
import * as c from '../controllers/fileController.js';
import { authenticate } from '../middleware/auth.js';
import { uploadMany, uploadSingle } from '../middleware/upload.js';

const router = Router();

/**
 * @openapi
 * /files/upload:
 *   post:
 *     tags: [Files]
 *     security: [{ bearerAuth: [] }]
 *     summary: Завантажити файл (JPEG, PNG, GIF, PDF; розмір ≤ MAX_FILE_SIZE)
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema: { type: object, properties: { file: { type: string, format: binary }, taskId: { type: integer } } }
 *     responses:
 *       201: { description: Метадані файлу }
 *       400: { description: "Недозволений тип або завеликий файл" }
 *       401: { description: Без токена }
 * /files/upload-many:
 *   post:
 *     tags: [Files]
 *     security: [{ bearerAuth: [] }]
 *     summary: Завантажити до 5 файлів одночасно (поле files)
 *     responses: { 201: { description: Масив метаданих } }
 * /files/{id}:
 *   get: { tags: [Files], summary: Отримати файл, parameters: [{ in: path, name: id, required: true, schema: { type: integer } }], responses: { 200: { description: Вміст файлу }, 404: { description: Не знайдено } } }
 *   put: { tags: [Files], security: [{ bearerAuth: [] }], summary: Замінити файл (власник або ADMIN), parameters: [{ in: path, name: id, required: true, schema: { type: integer } }], responses: { 200: { description: Оновлено } } }
 *   delete: { tags: [Files], security: [{ bearerAuth: [] }], summary: Видалити (власник або ADMIN), parameters: [{ in: path, name: id, required: true, schema: { type: integer } }], responses: { 204: { description: Видалено }, 403: { description: Не власник } } }
 */
router.post('/upload', authenticate, uploadSingle, c.upload);
router.post('/upload-many', authenticate, uploadMany, c.uploadMany);
router.get('/:id', c.getById);
router.put('/:id', authenticate, uploadSingle, c.replace);
router.delete('/:id', authenticate, c.remove);

export default router;
