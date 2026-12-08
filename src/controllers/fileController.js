import fs from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '../db.js';
import { logAction } from '../middleware/actionLog.js';
import { uploadDir } from '../middleware/upload.js';
import { badRequest, forbidden, notFound } from '../utils/httpError.js';
import { parseId } from '../utils/validate.js';

const meta = (f, ownerId, taskId) => ({
  originalName: f.originalname,
  storedName: f.filename,
  mimeType: f.mimetype,
  size: f.size,
  ownerId,
  taskId: taskId ?? null,
});

async function saveMeta(files, req) {
  const taskId = req.body?.taskId ? Number(req.body.taskId) : null;
  try {
    return await prisma.$transaction(files.map((f) => prisma.file.create({ data: meta(f, req.user.id, taskId) })));
  } catch (err) {
    // Якщо запис у БД не вдався — видаляємо «осиротілі» файли з диска
    await Promise.all(files.map((f) => fs.unlink(f.path).catch(() => {})));
    throw err;
  }
}

export async function upload(req, res) {
  if (!req.file) throw badRequest('Файл не передано (поле "file")');
  const [file] = await saveMeta([req.file], req);
  logAction(req, 'file_upload', 'File', file.id);
  res.status(201).json(file);
}

export async function uploadMany(req, res) {
  if (!req.files?.length) throw badRequest('Файли не передано (поле "files")');
  const files = await saveMeta(req.files, req);
  res.status(201).json(files);
}

async function ownedFile(req) {
  const file = await prisma.file.findUnique({ where: { id: parseId(req.params.id) } });
  if (!file) throw notFound('Файл не знайдено');
  if (file.ownerId !== req.user.id && req.user.role !== 'ADMIN') throw forbidden();
  return file;
}

export async function getById(req, res) {
  const file = await prisma.file.findUnique({ where: { id: parseId(req.params.id) } });
  if (!file) throw notFound('Файл не знайдено');
  res.type(file.mimeType);
  res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(file.originalName)}`);
  res.sendFile(path.join(uploadDir, file.storedName));
}

/** PUT /files/:id — заміна вмісту файлу (оновлення) */
export async function replace(req, res) {
  const old = await ownedFile(req);
  if (!req.file) throw badRequest('Файл не передано (поле "file")');
  const updated = await prisma.file.update({
    where: { id: old.id },
    data: { originalName: req.file.originalname, storedName: req.file.filename, mimeType: req.file.mimetype, size: req.file.size },
  });
  await fs.unlink(path.join(uploadDir, old.storedName)).catch(() => {});
  res.json(updated);
}

export async function remove(req, res) {
  const file = await ownedFile(req);
  await prisma.file.delete({ where: { id: file.id } });
  await fs.unlink(path.join(uploadDir, file.storedName)).catch(() => {});
  logAction(req, 'file_delete', 'File', file.id);
  res.status(204).end();
}
