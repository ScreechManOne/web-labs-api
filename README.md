# TaskFlow API

Серверна частина системи управління задачами (ЛР 1–3 з ОК «Вебпрограмування»).
Автор: Подзюбанчук Тимур Артемович, група ІПЗ-41.

**Стек:** Node.js 24 LTS, Express 5, PostgreSQL 14+, Prisma 7 (адаптер pg), JWT + Argon2id, Multer 2, Swagger, Socket.io 4, helmet, cors, express-rate-limit, node:test + supertest.

## Локальний запуск
```bash
npm install
cp .env.example .env            # заповнити DATABASE_URL і секрети
npx prisma migrate dev --name init
npx prisma generate
npm run db:seed                 # тестові дані (admin@taskflow.local / Password123)
npm run dev                     # http://localhost:3000
```
- Swagger: http://localhost:3000/api-docs
- Перевірка стану: http://localhost:3000/health

## Тести
```bash
cp .env.test.example .env.test   # окрема БД taskflow_test
# застосувати міграції до тестової БД (PowerShell):
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/taskflow_test?schema=public"; npx prisma migrate deploy
npm test
```

## REST API (коротко)
| Метод | Шлях | Доступ |
|---|---|---|
| POST | /api/auth/register, /login, /refresh, /logout | публічний |
| GET | /api/auth/me | авторизований |
| POST | /api/auth/change-password | авторизований |
| GET, POST | /api/users | GET — авторизований, POST — ADMIN |
| GET, PUT, DELETE | /api/users/:id | PUT — ADMIN/MODERATOR, DELETE — ADMIN |
| GET, POST | /api/projects | учасник |
| GET, PUT, DELETE | /api/projects/:id | учасник / власник |
| POST | /api/projects/:id/members | власник, учасник |
| GET, POST | /api/projects/:projectId/tasks | учасник (VIEWER — лише читання) |
| GET, PUT, DELETE | /api/tasks/:id | учасник |
| PATCH | /api/tasks/:id/move | учасник (drag and drop) |
| GET, POST | /api/tasks/:taskId/comments | учасник |
| POST | /api/files/upload, /api/files/upload-many | авторизований |
| GET, PUT, DELETE | /api/files/:id | GET — публічний; PUT/DELETE — власник або ADMIN |
| GET | /api/notifications | авторизований |
| POST | /api/notifications/:id/read, /read-all | авторизований |
| GET | /api/stats | авторизований |

Повний опис з прикладами — у Swagger.

## WebSocket API (Socket.io)
Підключення: `io(SERVER_URL, { auth: { token: accessToken } })`. Без валідного токена — помилка `unauthorized`.

Після підключення сокет автоматично входить у кімнати `user:<id>` і `users`.

**Клієнт → сервер**
| Подія | Дані | Відповідь (ack) |
|---|---|---|
| `room:join` | `{ projectId }` | `{ ok, room }` або `{ ok: false, error }` |
| `room:leave` | `{ projectId }` | `{ ok }` |
| `events:sync` | `{ lastSeq }` | `{ ok, events: [{ seq, room, name, payload }] }` |
| `notifications:unread` | — | `{ unread }` |

**Сервер → клієнт**
| Подія | Кімната | Дані |
|---|---|---|
| `task:created`, `task:updated`, `task:moved` | `project:<id>` | задача + `_seq` |
| `task:deleted` | `project:<id>` | `{ id, _seq }` |
| `comment:created` | `project:<id>` | коментар з автором |
| `project:updated` | `project:<id>` | проєкт |
| `users:changed` | `users` | `{ action, id }` |
| `notification` | `user:<id>` | `{ id, type, priority, title, body, data, createdAt }` |
| `user:online`, `user:offline` | усі | `{ userId }` |
| `users:online` | сокет | масив id онлайн-користувачів |
| `error:event` | сокет | `{ event, message }` |

Обмеження: не більше 30 подій за 10 с на одне з'єднання.

## Деплой
Розгорнуто на Render за Blueprint `render.yaml` (PostgreSQL + Web Service): **https://taskflow-api-tu3a.onrender.com** (Swagger — `/api-docs`, стан — `/health`). Клієнт: https://web-labs-client.vercel.app. Безкоштовний сервіс засинає без запитів, перший запит може тривати до хвилини. Детально — у `reports/lab3-report.md`.

## Звіти
- `reports/lab1-report.md`
- `reports/lab2-report.md`
- `reports/lab3-report.md`
