# Звіт з лабораторної роботи №1

**Тема:** Розроблення backend архітектури та основного функціоналу
**Виконав:** Подзюбанчук Тимур Артемович, група ІПЗ-41
**Репозиторій:** https://github.com/ЛОГІН/web-labs-api

## 1. Мета
Створити серверну частину вебзастосунку на Node.js + Express.js, спроєктувати структуру бази даних PostgreSQL та реалізувати базові операції з даними.

## 2. Предметна область
**TaskFlow — система управління задачами (Task Management).** Сутності: користувачі (`User`), проєкти (`Project`), учасники проєкту (`ProjectMember`, зв'язок M:N), задачі (`Task`), коментарі (`Comment`), файли (`File`), сповіщення (`Notification`).

Обґрунтування вибору: понад 5 пов'язаних сутностей; зв'язки 1:N (проєкт → задачі, задача → коментарі) та M:N (користувачі ↔ проєкти); ролі (USER/MODERATOR/ADMIN і ролі в проєкті OWNER/MEMBER/VIEWER); природний real-time (зміни задач, коментарі, сповіщення); вкладення файлів до задач.

## 3. Структура проєкту
```
src/
├── app.js              — Express-застосунок, middleware, маршрути
├── server.js           — запуск HTTP-сервера + Socket.io
├── db.js               — єдиний Prisma Client (адаптер pg)
├── controllers/        — обробники запитів (auth, users, projects, tasks, comments, files…)
├── routes/             — маршрути REST + Swagger JSDoc
├── middleware/         — auth, authorize, upload, errorHandler, actionLog
├── services/           — access (права), notify, realtime, cache
├── utils/              — validate, pagination, jwt, password, httpError
prisma/schema.prisma    — моделі та зв'язки
reports/                — звіти
```
Модель у проєкті — схема Prisma (`prisma/schema.prisma`), CRUD-методи надає згенерований Prisma Client.

## 4. Схема бази даних
| Модель | Ключові поля | Зв'язки |
|---|---|---|
| User | id, email (unique), name, passwordHash, role | 1:N Project (owner), M:N Project (через ProjectMember), 1:N Task (assignee/creator) |
| Project | id, name, description, ownerId | 1:N Task, M:N User |
| ProjectMember | projectId + userId (складений PK), role | зв'язкова таблиця |
| Task | id, title, description, status, priority, position, dueDate | N:1 Project, N:1 User, 1:N Comment, 1:N File |
| Comment | id, body, taskId, authorId | N:1 Task, N:1 User |
| File | id, originalName, storedName, mimeType, size | N:1 User, N:1 Task |

## 5. Реалізований CRUD
| Метод | Шлях | Опис |
|---|---|---|
| GET | /api/projects | список з пошуком і пагінацією |
| POST | /api/projects | створення |
| GET | /api/projects/:id | один проєкт з учасниками |
| PUT | /api/projects/:id | оновлення |
| DELETE | /api/projects/:id | видалення |
| GET/POST | /api/projects/:projectId/tasks | задачі проєкту |
| GET/PUT/DELETE | /api/tasks/:id | одна задача |
| GET/POST | /api/tasks/:taskId/comments | коментарі |
| GET/POST/PUT/DELETE | /api/users… | користувачі |

## 6. Валідація та обробка помилок
- `utils/validate.js` — перевірка обов'язкових полів, типів, довжини, email, дат, допустимих значень; помилка 400 з переліком полів (`details`).
- Централізований `errorHandler`: 400 (валідація, Multer), 401, 403, 404, 409 (порушення унікальності Prisma P2002), 500.
- Налаштування — у `.env` (`DATABASE_URL`, `PORT`…), приклад — `.env.example`.

## 7. Документація API
Swagger UI доступний за адресою `/api-docs`.

## 8. Скріншоти

**Рисунок 1 — Стан міграцій Prisma і запуск сервера**

![Міграції та запуск](img/l1_start.png)

**Рисунок 2 — CRUD-запити: створення, отримання, оновлення, видалення, пошук і пагінація**

![CRUD](img/l1_crud.png)

**Рисунок 3 — Помилка валідації (400) і неіснуючий ресурс (404)**

![Помилки](img/l1_errors.png)

**Рисунок 4 — Swagger UI**

![Swagger UI](img/swagger.png)

## 9. Висновки
Створено серверну частину на Express.js з базою PostgreSQL через Prisma ORM, реалізовано CRUD для основних сутностей, валідацію вхідних даних і централізовану обробку помилок; структура проєкту відповідає MVC (моделі — схема Prisma, контролери, маршрути).

## 10. Відповіді на контрольні питання
1. **Node.js** — середовище виконання JavaScript на рушії V8 з неблокуючим вводом-виводом; переваги: одна мова на клієнті й сервері, висока продуктивність I/O, екосистема npm.
2. **Синхронні vs асинхронні операції:** синхронна блокує потік (`fs.readFileSync`), асинхронна повертає керування й завершується пізніше (`await fs.promises.readFile`, запит до БД).
3. **Middleware Express** — функція `(req, res, next)`, що обробляє запит у ланцюжку: `express.json()`, `helmet()`, `authenticate`.
4. **ORM** відображає таблиці на об'єкти; Prisma дає типобезпечні запити, міграції, захист від SQL-ін'єкцій і зручні зв'язки (`include`).
5. **REST:** ресурси за URL, стандартні методи — GET (read), POST (create), PUT/PATCH (update), DELETE (delete); відсутність стану між запитами.
6. **Серверна валідація** перевіряє дані незалежно від клієнта, бо клієнтську перевірку легко обійти.
7. **MVC у проєкті:** Model — схема Prisma; Controller — `src/controllers`; View — JSON-відповіді (і клієнт на React).
8. **Міграції Prisma:** `prisma migrate dev` порівнює схему з БД, створює SQL-міграцію в `prisma/migrations` і застосовує її.
9. **Змінні середовища** зберігають конфігурацію й секрети поза кодом; різні значення для розробки, тестів і продакшну.
10. **Захист endpoint-ів:** автентифікація JWT, авторизація за ролями, валідація, rate limiting, helmet, CORS, параметризовані запити.
