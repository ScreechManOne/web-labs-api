import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { api, prisma, registerUser, resetDb } from './helpers.js';

process.env.NODE_ENV = 'test';

describe('Auth', () => {
  before(resetDb);
  after(() => prisma.$disconnect());

  test('реєстрація повертає користувача і пару токенів', async () => {
    const res = await api().post('/api/auth/register').send({ email: 'a@test.ua', name: 'Анна', password: 'Password123' });
    assert.equal(res.status, 201);
    assert.ok(res.body.accessToken);
    assert.ok(res.body.refreshToken);
    assert.equal(res.body.user.passwordHash, undefined);
  });

  test('повторний email -> 409', async () => {
    const res = await api().post('/api/auth/register').send({ email: 'a@test.ua', name: 'Анна', password: 'Password123' });
    assert.equal(res.status, 409);
  });

  test('короткий пароль -> 400', async () => {
    const res = await api().post('/api/auth/register').send({ email: 'b@test.ua', name: 'Борис', password: '123' });
    assert.equal(res.status, 400);
    assert.ok(res.body.details.password);
  });

  test('вхід з правильним паролем', async () => {
    const res = await api().post('/api/auth/login').send({ email: 'a@test.ua', password: 'Password123' });
    assert.equal(res.status, 200);
    assert.ok(res.body.accessToken);
  });

  test('неправильний пароль -> 401 з тим самим повідомленням, що й для невідомого email', async () => {
    const wrongPass = await api().post('/api/auth/login').send({ email: 'a@test.ua', password: 'WrongPass1' });
    const wrongEmail = await api().post('/api/auth/login').send({ email: 'zzz@test.ua', password: 'Password123' });
    assert.equal(wrongPass.status, 401);
    assert.equal(wrongPass.body.error, wrongEmail.body.error);
  });

  test('refresh ротує токен, повторне використання відхиляється', async () => {
    const { refreshToken } = await registerUser();
    const first = await api().post('/api/auth/refresh').send({ refreshToken });
    assert.equal(first.status, 200);
    assert.notEqual(first.body.refreshToken, refreshToken);
    const reuse = await api().post('/api/auth/refresh').send({ refreshToken });
    assert.equal(reuse.status, 401);
    // Після виявлення повторного використання відкликано й новий токен
    const afterReuse = await api().post('/api/auth/refresh').send({ refreshToken: first.body.refreshToken });
    assert.equal(afterReuse.status, 401);
  });

  test('logout відкликає refresh-токен', async () => {
    const { refreshToken } = await registerUser();
    const out = await api().post('/api/auth/logout').send({ refreshToken });
    assert.equal(out.status, 204);
    const res = await api().post('/api/auth/refresh').send({ refreshToken });
    assert.equal(res.status, 401);
  });

  test('захищений маршрут без токена -> 401, USER не може видалити користувача -> 403', async () => {
    assert.equal((await api().get('/api/auth/me')).status, 401);
    const u = await registerUser();
    const res = await api().delete(`/api/users/${u.user.id}`).set('Authorization', `Bearer ${u.accessToken}`);
    assert.equal(res.status, 403);
  });
});
