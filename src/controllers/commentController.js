import { prisma } from '../db.js';
import { requireProjectAccess } from '../services/access.js';
import { notify } from '../services/notify.js';
import { broadcast } from '../services/realtime.js';
import { notFound } from '../utils/httpError.js';
import { getPagination, paginated } from '../utils/pagination.js';
import { parseId, validate } from '../utils/validate.js';

async function taskOr404(id) {
  const task = await prisma.task.findUnique({ where: { id }, select: { id: true, projectId: true, assigneeId: true, creatorId: true, title: true } });
  if (!task) throw notFound('Задачу не знайдено');
  return task;
}

export async function list(req, res) {
  const task = await taskOr404(parseId(req.params.taskId));
  await requireProjectAccess(req.user, task.projectId);
  const pg = getPagination(req.query);
  const where = { taskId: task.id };
  const [data, total] = await prisma.$transaction([
    prisma.comment.findMany({ where, include: { author: { select: { id: true, name: true } } }, orderBy: { createdAt: 'asc' }, skip: pg.skip, take: pg.limit }),
    prisma.comment.count({ where }),
  ]);
  res.json(paginated(data, total, pg));
}

export async function create(req, res) {
  const task = await taskOr404(parseId(req.params.taskId));
  await requireProjectAccess(req.user, task.projectId, { write: true });
  const { body } = validate(req.body, { body: ['required', 'string', ['max', 5000]] });
  const comment = await prisma.comment.create({ data: { body, taskId: task.id, authorId: req.user.id }, include: { author: { select: { id: true, name: true } } } });
  await broadcast(`project:${task.projectId}`, 'comment:created', comment);
  for (const uid of new Set([task.assigneeId, task.creatorId])) {
    if (uid && uid !== req.user.id) {
      await notify(uid, { type: 'COMMENT_ADDED', title: `Новий коментар до «${task.title}»`, body: body.slice(0, 140), data: { taskId: task.id } });
    }
  }
  res.status(201).json(comment);
}
