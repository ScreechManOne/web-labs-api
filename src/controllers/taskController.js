import { prisma } from '../db.js';
import { logAction } from '../middleware/actionLog.js';
import { projectMemberIds, requireProjectAccess } from '../services/access.js';
import { invalidate } from '../services/cache.js';
import { notify, notifyMany } from '../services/notify.js';
import { broadcast } from '../services/realtime.js';
import { notFound } from '../utils/httpError.js';
import { getPagination, paginated } from '../utils/pagination.js';
import { parseId, validate } from '../utils/validate.js';

const STATUSES = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const SORTABLE = ['createdAt', 'dueDate', 'priority', 'title', 'position'];

const schema = {
  title: ['required', 'string', ['min', 2], ['max', 200]],
  description: ['string', ['max', 20000]],
  status: [['oneOf', STATUSES]],
  priority: [['oneOf', PRIORITIES]],
  dueDate: ['date'],
  assigneeId: ['int'],
};

const include = { assignee: { select: { id: true, name: true } }, _count: { select: { comments: true, files: true } } };

async function loadTask(id) {
  const task = await prisma.task.findUnique({ where: { id } });
  if (!task) throw notFound('Задачу не знайдено');
  return task;
}

/**
 * GET /projects/:projectId/tasks — пошук, фільтри (status, priority, assigneeId, dueFrom/dueTo),
 * сортування, пагінація; або курсорна пагінація для нескінченної прокрутки (?cursor=<id>).
 */
export async function list(req, res) {
  const projectId = parseId(req.params.projectId);
  await requireProjectAccess(req.user, projectId);
  const { search, status, priority, assigneeId, dueFrom, dueTo, cursor } = req.query;
  const where = { projectId };
  if (search) where.OR = [{ title: { contains: String(search), mode: 'insensitive' } }, { description: { contains: String(search), mode: 'insensitive' } }];
  if (STATUSES.includes(status)) where.status = status;
  if (PRIORITIES.includes(priority)) where.priority = priority;
  if (assigneeId) where.assigneeId = Number(assigneeId);
  if (dueFrom || dueTo) where.dueDate = { ...(dueFrom && { gte: new Date(dueFrom) }), ...(dueTo && { lte: new Date(dueTo) }) };
  const sortBy = SORTABLE.includes(req.query.sortBy) ? req.query.sortBy : 'position';
  const orderBy = [{ [sortBy]: req.query.order === 'desc' ? 'desc' : 'asc' }, { id: 'asc' }];
  const pg = getPagination(req.query);

  if (cursor) {
    const items = await prisma.task.findMany({ where, include, orderBy, take: pg.limit + 1, cursor: { id: Number(cursor) }, skip: 1 });
    const hasMore = items.length > pg.limit;
    const data = items.slice(0, pg.limit);
    return res.json({ data, nextCursor: hasMore ? data.at(-1).id : null });
  }
  const [data, total] = await prisma.$transaction([
    prisma.task.findMany({ where, include, orderBy, skip: pg.skip, take: pg.limit }),
    prisma.task.count({ where }),
  ]);
  res.json(paginated(data, total, pg));
}

export async function getById(req, res) {
  const task = await prisma.task.findUnique({
    where: { id: parseId(req.params.id) },
    include: { ...include, creator: { select: { id: true, name: true } }, files: true },
  });
  if (!task) throw notFound('Задачу не знайдено');
  await requireProjectAccess(req.user, task.projectId);
  res.json(task);
}

export async function create(req, res) {
  const projectId = parseId(req.params.projectId);
  await requireProjectAccess(req.user, projectId, { write: true });
  const data = validate(req.body, schema);
  const position = await prisma.task.count({ where: { projectId, status: data.status ?? 'TODO' } });
  const task = await prisma.task.create({ data: { ...data, projectId, creatorId: req.user.id, position }, include });
  await broadcast(`project:${projectId}`, 'task:created', task);
  if (task.assigneeId && task.assigneeId !== req.user.id) {
    await notify(task.assigneeId, { type: 'TASK_ASSIGNED', priority: task.priority === 'URGENT' ? 'HIGH' : 'NORMAL', title: 'Вам призначено задачу', body: task.title, data: { taskId: task.id, projectId } });
  }
  logAction(req, 'task_create', 'Task', task.id);
  invalidate('stats:');
  res.status(201).json(task);
}

export async function update(req, res) {
  const id = parseId(req.params.id);
  const before = await loadTask(id);
  await requireProjectAccess(req.user, before.projectId, { write: true });
  const data = validate(req.body, schema, { partial: true });
  const task = await prisma.task.update({ where: { id }, data, include });
  await broadcast(`project:${task.projectId}`, 'task:updated', task);
  if (data.assigneeId && data.assigneeId !== before.assigneeId && data.assigneeId !== req.user.id) {
    await notify(data.assigneeId, { type: 'TASK_ASSIGNED', title: 'Вам призначено задачу', body: task.title, data: { taskId: id } });
  }
  if (data.status && data.status !== before.status) {
    const ids = (await projectMemberIds(task.projectId)).filter((u) => u !== req.user.id);
    await notifyMany(ids, { type: 'TASK_UPDATED', priority: 'LOW', title: `Статус задачі змінено на ${data.status}`, body: task.title, data: { taskId: id } });
  }
  invalidate('stats:');
  res.json(task);
}

/** PATCH /tasks/:id/move — перетягування на дошці: { status, position } */
export async function move(req, res) {
  const id = parseId(req.params.id);
  const task = await loadTask(id);
  await requireProjectAccess(req.user, task.projectId, { write: true });
  const { status, position } = validate(req.body, { status: ['required', ['oneOf', STATUSES]], position: ['required', 'int'] });
  await prisma.$transaction(async (tx) => {
    // Прибрати з поточної колонки
    await tx.task.updateMany({ where: { projectId: task.projectId, status: task.status, position: { gt: task.position } }, data: { position: { decrement: 1 } } });
    // Звільнити місце в новій колонці
    await tx.task.updateMany({ where: { projectId: task.projectId, status, position: { gte: position }, NOT: { id } }, data: { position: { increment: 1 } } });
    await tx.task.update({ where: { id }, data: { status, position } });
  });
  const moved = await prisma.task.findUnique({ where: { id }, include });
  await broadcast(`project:${task.projectId}`, 'task:moved', moved);
  invalidate('stats:');
  res.json(moved);
}

export async function remove(req, res) {
  const id = parseId(req.params.id);
  const task = await loadTask(id);
  await requireProjectAccess(req.user, task.projectId, { write: true });
  await prisma.task.delete({ where: { id } });
  await broadcast(`project:${task.projectId}`, 'task:deleted', { id });
  logAction(req, 'task_delete', 'Task', id);
  invalidate('stats:');
  res.status(204).end();
}
