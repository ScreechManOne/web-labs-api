import multer from 'multer';
import { HttpError } from '../utils/httpError.js';

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `Файл завеликий. Максимум ${Math.round((Number(process.env.MAX_FILE_SIZE) || 5242880) / 1024 / 1024 * 10) / 10} МБ`
        : `Помилка завантаження: ${err.message}`;
    return res.status(400).json({ error: message });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.details && { details: err.details }) });
  }
  // Prisma: порушення унікальності / запис не знайдено
  if (err?.code === 'P2002') return res.status(409).json({ error: 'Запис з такими даними вже існує' });
  if (err?.code === 'P2025') return res.status(404).json({ error: 'Не знайдено' });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Некоректний JSON' });
  console.error(err);
  res.status(500).json({ error: 'Внутрішня помилка сервера' });
}
