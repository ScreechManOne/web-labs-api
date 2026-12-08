import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, describe, test } from 'node:test';
import { io as Client } from 'socket.io-client';
import { app } from '../src/app.js';
import { initSocket } from '../src/socket/index.js';
import { notify } from '../src/services/notify.js';
import { api, prisma, registerUser, resetDb } from './helpers.js';

process.env.NODE_ENV = 'test';

const once = (socket, event) => new Promise((resolve) => socket.once(event, resolve));
const connect = (url, token) =>
  new Promise((resolve, reject) => {
    const s = Client(url, { auth: { token }, transports: ['websocket'], forceNew: true });
    s.on('connect', () => resolve(s));
    s.on('connect_error', (e) => reject(e));
  });

describe('WebSocket', () => {
  let server;
  let url;
  let a;
  let b;
  let c;
  let projectId;
  const sockets = [];

  before(async () => {
    await resetDb();
    server = createServer(app);
    initSocket(server);
    await new Promise((r) => server.listen(0, r));
    url = `http://localhost:${server.address().port}`;
    [a, b, c] = [await registerUser(), await registerUser(), await registerUser()];
    const p = await api().post('/api/projects').set('Authorization', `Bearer ${a.accessToken}`).send({ name: 'Проєкт' });
    projectId = p.body.id;
    await api().post(`/api/projects/${projectId}/members`).set('Authorization', `Bearer ${a.accessToken}`).send({ email: b.email });
  });

  after(async () => {
    sockets.forEach((s) => s.close());
    await new Promise((r) => server.close(r));
    await prisma.$disconnect();
  });

  test('з\'єднання без токена відхиляється', async () => {
    await assert.rejects(connect(url, undefined), /unauthorized/);
  });

  test('подія кімнати проєкту приходить лише учасникам кімнати', async () => {
    const sa = await connect(url, a.accessToken);
    const sb = await connect(url, b.accessToken);
    const sc = await connect(url, c.accessToken);
    sockets.push(sa, sb, sc);
    const ackB = await sb.emitWithAck('room:join', { projectId });
    assert.equal(ackB.ok, true);
    const ackC = await sc.emitWithAck('room:join', { projectId });
    assert.equal(ackC.ok, false); // C не є учасником

    let cGot = false;
    sc.on('task:created', () => (cGot = true));
    const received = once(sb, 'task:created');
    await api().post(`/api/projects/${projectId}/tasks`).set('Authorization', `Bearer ${a.accessToken}`).send({ title: 'Нова задача' });
    const task = await received;
    assert.equal(task.title, 'Нова задача');
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(cGot, false);
  });

  test('особисте сповіщення отримує лише адресат', async () => {
    const [sa, sb] = sockets;
    let aGot = false;
    sa.on('notification', () => (aGot = true));
    const got = once(sb, 'notification');
    await notify(b.user.id, { type: 'SYSTEM', title: 'Привіт, B' });
    const n = await got;
    assert.equal(n.title, 'Привіт, B');
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(aGot, false);
  });
});
