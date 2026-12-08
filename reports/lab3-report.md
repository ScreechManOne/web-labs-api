# Звіт з лабораторної роботи №3

**Тема:** Взаємодія в реальному часі та фіналізація серверної частини
**Виконав:** Подзюбанчук Тимур Артемович, група ІПЗ-41
**Репозиторій:** https://github.com/ЛОГІН/web-labs-api
**Розгорнутий сервер:** https://taskflow-api-tu3a.onrender.com · **клієнт:** https://web-labs-client.vercel.app

## 1. Мета
Опанувати обмін даними в реальному часі через WebSocket/Socket.io, оптимізувати роботу з БД, протестувати й розгорнути серверний застосунок.

## 2. Обрані real-time функції
| Подія | Кімната | Коли надсилається |
|---|---|---|
| `task:created`, `task:updated`, `task:moved`, `task:deleted` | `project:<id>` | зміни задач |
| `comment:created` | `project:<id>` | новий коментар |
| `project:updated` | `project:<id>` | зміна проєкту |
| `users:changed` | `users` | CRUD користувачів (для клієнта ЛР5–6) |
| `notification` | `user:<id>` | персональне сповіщення |
| `user:online` / `user:offline`, `users:online` | усі | онлайн-статус |
| `error:event` | сокет | помилка обробки події |

Клієнтські події: `room:join` (з ack, перевірка прав), `room:leave`, `events:sync` (запит пропущених подій за `lastSeq`), `notifications:unread`.

## 3. Виконані завдання
| Рівень | Завдання | Реалізація |
|---|---|---|
| 1 | Інтеграція Socket.io | `src/socket/index.js`, `createServer(app)` у `server.js` |
| 1 | Система кімнат | `user:<id>`, `project:<id>`, `users` |
| 1 | Real-time оновлення сутності | задачі |
| 1 | Сповіщення | модель `Notification`, `services/notify.js`, REST `/api/notifications` |
| 1 | Оптимізація запитів | індекси, `select`/`include` |
| 1 | Деплой | Render (інструкція нижче) |
| 2 | JWT-автентифікація WebSocket | `io.use` + `socket.handshake.auth.token`, помилка `unauthorized` |
| 2 | Типи й пріоритети сповіщень | `NotificationType`, `NotificationPriority` |
| 2 | Real-time для всіх основних сутностей | задачі, коментарі, проєкти, користувачі |
| 2 | Онлайн-статус | лічильник з'єднань на користувача |
| 2 | Відновлення пропущених подій | таблиця `Event` (seq) + `events:sync`; `connectionStateRecovery` |
| 2 | Індекси, eager loading, кешування | `@@index`, `_count`/`include`, кеш статистики 60 с |
| 3 | Rate limiting WebSocket-подій | 30 подій / 10 с на з'єднання |
| 3 | Пакетні сповіщення | `notifyMany()` |
| 3 | Документація WebSocket API | розділ README «WebSocket API» |

## 4. Оптимізація БД
Індекси в `schema.prisma`: `Task(projectId, status, position)` — вибірка дошки; `Task(assigneeId)`, `Task(dueDate)`; `Notification(userId, readAt, createdAt)`; `Event(room, seq)`; `Comment(taskId, createdAt)`.

Порівняння `EXPLAIN ANALYZE` на таблиці з 50 000 задач (рисунок 2 у розділі 7):
```sql
EXPLAIN ANALYZE SELECT * FROM "Task" WHERE "projectId" = 1 AND status = 'IN_PROGRESS' ORDER BY position LIMIT 20;
```
| | До індексу | Після індексу |
|---|---|---|
| План | Seq Scan | Index Scan using Task_projectId_status_position_idx |
| Час | 5,45 мс | 0,09 мс |

N+1: список проєктів повертає власника та кількість задач/учасників одним запитом (`select` з `_count`) замість окремого запиту на кожен проєкт. Пагінація є в усіх списках.

## 5. Тести
`tests/socket.test.js`: з'єднання без токена відхиляється; подія кімнати приходить лише учасникам; персональне сповіщення отримує лише адресат.

## 6. Розгортання (Render)
1. БД: PostgreSQL на Render (free), `DATABASE_URL` підставляється автоматично з Blueprint; секрети JWT генерує Render (`generateValue`).
2. Розгортання описано у `render.yaml` (Blueprint): Render → New → Blueprint → репозиторій створює БД PostgreSQL і вебсервіс. Build: `npm ci && npx prisma generate`; Start: `npx prisma migrate deploy && node prisma/seed.js && node src/server.js`.
3. Змінні: `DATABASE_URL`, `JWT_SECRET`, `REFRESH_TOKEN_SECRET`, `JWT_EXPIRES_IN`, `REFRESH_TOKEN_EXPIRES_IN`, `FRONTEND_URL`, `MAX_FILE_SIZE`, `UPLOAD_DIR`.
4. Після деплою: `npx prisma migrate deploy` (Render Shell або Pre-Deploy Command).
5. Перевірка: `GET /health`, `/api-docs`, WebSocket із двох вкладок.

Обмеження free tier: сервіс «засинає» через 15 хв без запитів (перший запит до хвилини, WebSocket перепідключається); файлова система тимчасова — завантажені файли зникають після перезапуску (для продакшну — S3-сумісне сховище).

## 7. Скріншоти

Розгорнутий сервер: **https://taskflow-api-tu3a.onrender.com** (Swagger: `/api-docs`, перевірка стану: `/health`).

**Рисунок 1 — Два клієнти Socket.io: відхилення з'єднання без токена, онлайн-статус, події `task:created` і `task:updated` в обох вкладках**

![Real-time](img/l3_realtime.png)

**Рисунок 2 — EXPLAIN ANALYZE до і після складеного індексу (50 000 задач): Seq Scan 5,45 мс → Index Scan 0,09 мс**

![EXPLAIN ANALYZE](img/l3_explain.png)

**Рисунок 3 — Сервіс на Render (статус Live)**

![Render](img/l3_render.png)

**Рисунок 4 — `/health` на живому сервері**

![health](img/l3_health_live.png)

**Рисунок 5 — Результат `npm test`, включно з тестами WebSocket**

![npm test](img/test.png)

## 8. Висновки
Сервер доповнено двостороннім обміном подіями через Socket.io з JWT-автентифікацією, кімнатами, онлайн-статусом, персональними сповіщеннями з типами й пріоритетами та відновленням пропущених подій; додано індекси, усунено N+1, додано кешування; підготовлено розгортання на Render.

## 9. Відповіді на контрольні питання
1. **WebSocket vs HTTP/polling:** постійне двостороннє з'єднання з малими затримками; polling робить зайві запити. HTTP — для CRUD, WebSocket — для подій у реальному часі.
2. **Socket.io** додає кімнати, автоматичне перепідключення, ack, fallback на long-polling; має власний протокол, тому несумісний з «чистим» WebSocket-клієнтом.
3. **Rooms vs namespaces:** namespace — окремий канал (`/admin`), room — група сокетів усередині namespace; у проєкті — кімнати користувача та проєкту.
4. **Автентифікація WS** — токен у `handshake.auth`, перевірка в `io.use`; при закінченні токена клієнт перепідключається з новим.
5. **Відновлення стану:** клієнт передає `lastSeq` в `events:sync` і отримує пропущені події з таблиці `Event`.
6. **B-tree індекс** — збалансоване дерево; стовпці обрано за умовами WHERE/ORDER BY; ціна — місце на диску і повільніші вставки.
7. **N+1** — 1 запит списку + N запитів для кожного елемента; виправлено через `include`/`select`.
8. **EXPLAIN ANALYZE** показує фактичний план і час; Seq Scan читає всю таблицю, Index Scan — лише потрібні рядки.
9. **Redis adapter** передає події між кількома екземплярами сервера; sticky sessions потрібні, щоб long-polling-запити клієнта потрапляли на той самий екземпляр.
10. **migrate deploy vs migrate dev:** deploy лише застосовує готові міграції (для продакшну), dev створює нові й може скинути БД.
