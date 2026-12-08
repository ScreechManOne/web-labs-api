import { prisma } from '../db.js';
import { logAction } from '../middleware/actionLog.js';
import { requireProjectAccess } from '../services/access.js';
import { notify } from '../services/notify.js';
import { broadcast } from '../services/realtime.js';
import { invalidate } from '../services/cache.js';
import { notFound } from '../utils/httpError.js';
import { getPagination, paginated } from '../utils/pagination.js';
import { parseId, validate } from '../utils/validate.js';

const schema = { name: ['required', 'string', ['min', 2], ['max', 120]], description: ['string', ['max', 2000]] };

const visibleTo = (user) =>
  user.role === 'ADMIN' ? {} : { OR: [{ ownerId: user.id }, { members: { some: { userId: user.id } } }] };

export async function list(req, res) {
  const pg = getPagination(req.query);
  const search = String(req.query.search || '').trim();
  const where = { AND: [visibleTo(req.user), search ? { name: { contains: search, mode: 'insensitive' } } : {}] };
  const [data, total] = await prisma.$transaction([
    prisma.project.findMany({
      where,
      // select замість окремих запитів на кожен проєкт — без проблеми N+1
      select: {
        id: true,
        name: true,
        description: true,
        createdAt: true,
        owner: { select: { id: true, name: true } },
        _count: { select: { tasks: true, members: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: pg.skip,
      take: pg.limit,
    }),
    prisma.project.count({ where }),
  ]);
  res.json(paginated(data, total, pg));
}

export async function getById(req, res) {
  const id = parseId(req.params.id);
  await requireProjectAccess(req.user, id);
  const project = await prisma.project.findUnique({
    where: { id },
    include: { owner: { select: { id: true, name: true } }, members: { include: { user: { select: { id: true, name: true, email: true } } } } },
  });
  if (!project) throw notFound();
  res.json(project);
}

export async function create(req, res) {
  const data = validate(req.body, schema);
  const project = await prisma.project.create({ data: { ...data, ownerId: req.user.id } });
  logAction(req, 'project_create', 'Project', project.id);
  invalidate('stats:');
  res.status(201).json(project);
}

export async function update(req, res) {
  const id = parseId(req.params.id);
  await requireProjectAccess(req.user, id, { write: true });
  const project = await prisma.project.update({ where: { id }, data: validate(req.body, schema, { partial: true }) });
  await broadcast(`project:${id}`, 'project:updated', project);
  res.json(project);
}

export async function remove(req, res) {
  const id = parseId(req.params.id);
  const role = await requireProjectAccess(req.user, id, { write: true });
  if (role !== 'OWNER') throw notFound();
  await prisma.project.delete({ where: { id } });
  logAction(req, 'project_delete', 'Project', id);
  invalidate('stats:');
  res.status(204).end();
}

export async function addMember(req, res) {
  const projectId = parseId(req.params.id);
  await requireProjectAccess(req.user, projectId, { write: true });
  const { email, role } = validate(req.body, { email: ['required', 'email'], role: [['oneOf', ['MEMBER', 'VIEWER']]] });
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user) throw notFound('Користувача з таким email не знайдено');
  const member = await prisma.projectMember.upsert({
    where: { projectId_userId: { projectId, userId: user.id } },
    update: { role: role ?? 'MEMBER' },
    create: { projectId, userId: user.id, role: role ?? 'MEMBER' },
  });
  await notify(user.id, {
    type: 'PROJECT_INVITE',
    title: 'Вас додано до проєкту',
    body: `Користувач ${req.user.name} додав вас до проєкту #${projectId}`,
    data: { projectId },
  });
  res.status(201).json(member);
}
