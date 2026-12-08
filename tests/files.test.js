import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { api, prisma, registerUser, resetDb } from './helpers.js';

process.env.NODE_ENV = 'test';

// Мінімальний валідний PNG 1x1
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/akBTPQAAAAASUVORK5CYII=',
  'base64',
);

describe('Files', () => {
  let token;
  let fileId;
  before(async () => {
    await resetDb();
    ({ accessToken: token } = await registerUser());
  });
  after(() => prisma.$disconnect());

  test('завантаження без токена -> 401', async () => {
    const res = await api().post('/api/files/upload').attach('file', PNG, 'a.png');
    assert.equal(res.status, 401);
  });

  test('валідний PNG завантажується', async () => {
    const res = await api().post('/api/files/upload').set('Authorization', `Bearer ${token}`).attach('file', PNG, { filename: 'a.png', contentType: 'image/png' });
    assert.equal(res.status, 201);
    assert.equal(res.body.mimeType, 'image/png');
    fileId = res.body.id;
  });

  test('.exe відхиляється -> 400', async () => {
    const res = await api().post('/api/files/upload').set('Authorization', `Bearer ${token}`).attach('file', Buffer.from('MZ'), { filename: 'virus.exe', contentType: 'application/x-msdownload' });
    assert.equal(res.status, 400);
  });

  test('завеликий файл -> 400 з повідомленням про розмір', async () => {
    const big = Buffer.alloc(Number(process.env.MAX_FILE_SIZE || 1048576) + 10, 0);
    const res = await api().post('/api/files/upload').set('Authorization', `Bearer ${token}`).attach('file', big, { filename: 'big.png', contentType: 'image/png' });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /завеликий/);
  });

  test('отримання і видалення файлу', async () => {
    const get = await api().get(`/api/files/${fileId}`);
    assert.equal(get.status, 200);
    const del = await api().delete(`/api/files/${fileId}`).set('Authorization', `Bearer ${token}`);
    assert.equal(del.status, 204);
    assert.equal((await api().get(`/api/files/${fileId}`)).status, 404);
  });
});
