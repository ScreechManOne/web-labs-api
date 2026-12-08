import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { badRequest } from '../utils/httpError.js';

const ALLOWED = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/gif': ['.gif'],
  'application/pdf': ['.pdf'],
};

export const uploadDir = path.resolve(process.env.UPLOAD_DIR || 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: uploadDir,
  // Безпечне ім'я: випадковий ідентифікатор + дозволене розширення
  filename: (_req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
});

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  const exts = ALLOWED[file.mimetype];
  if (!exts || !exts.includes(ext)) {
    return cb(badRequest('Недозволений тип файлу. Дозволено: JPEG, PNG, GIF, PDF'));
  }
  cb(null, true);
}

const limits = { fileSize: Number(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024 };

export const uploadSingle = multer({ storage, fileFilter, limits: { ...limits, files: 1 } }).single('file');
export const uploadMany = multer({ storage, fileFilter, limits: { ...limits, files: 5 } }).array('files', 5);
