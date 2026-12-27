# Архитектура платформы «Умная Школа» (v2)

## Допущения

1. **Стек**: Next.js App Router + TypeScript. Данные MVP — JSON-файл (`data/db.json`) с миграцией схемы; прод — PostgreSQL + транзакции.
2. **Время**: на бэкенде и в движке — **UTC ISO-8601**; у пользователя/кабинета явный `timezone` (по умолчанию `Europe/Moscow`).
3. **Видео**: LiveKit Cloud или Daily.co (SFU). В UI — iframe/SDK; локальный mock-класс без медиа-сервера.
4. **Доска**: tldraw / Excalidraw как embed; snapshot JSON сохраняется к `lessonId`.
5. **Файлы чата**: S3-совместимое хранилище + signed URLs; в MVP — локальные пути/URL.

---

## 1. Аудит приложенного примера (`raspisanie` Angular)

### Критические баги

| # | Проблема | Почему ломается | Исправление в движке v2 |
|---|----------|-----------------|------------------------|
| 1 | `day_number` = 2..8 (Пн–Вс) | Не совместим с `Date.getDay()` / ISO; путаница grid-column | ISO weekday Mon=0..Sun=6 + **конкретные даты UTC** |
| 2 | Нет календарных дат | Нельзя год, праздники, переносы | `startUtc`/`endUtc` на каждый урок |
| 3 | Коллизии только для `admin` | Ученик/учитель могут накладывать слоты | Всегда: tutor + student + room + buffer |
| 4 | Нет проверки ученика | Два урока одному ученику одновременно | `studentId` в `checkCollision` |
| 5 | Нет буфера между уроками | «Стык» 11:00–11:00 считается ок | `bufferMin` в overlap |
| 6 | `gridRowEnd = start + duration` | Минуты ≠ CSS grid rows | UI отдельно от модели времени |
| 7 | Фиксированные `timeSlots` vs произвольный `start_time` | Рассинхрон сетки и данных | Непрерывная шкала + дискретизация 15 мин при поиске |
| 8 | Edit identity: room+start+day | Нет стабильного id → ложные match | UUID `lesson.id` |
| 9 | Client-side check → POST | TOCTOU race | Серверная проверка + (прод) SELECT FOR UPDATE |
| 10 | Unavailability не участвует в addLesson | Окна «не могу» игнорируются | `exceptions` в availability expand |
| 11 | Автоген на бэкенде отсутствует в архиве | Непрозрачная логика | Чистый `generateSchedule()` в репозитории |
| 12 | Нет timezone | Ломается при удалённых учениках | `timezone` на availability rule |

### План исправления (выполнен в `src/lib/schedule/`)

1. Изолированный детерминированный модуль: `time`, `collision`, `availability`, `generate`, `ledger`.
2. Юнит-тесты: `schedule.test.ts` (все OK).
3. API: `/api/schedule/suggest`, `/api/schedule/generate`, `/api/lessons/complete` (идемпотентное списание).

---

## 2. Модель данных (сущности)

```
Users ──┬── TutorProfiles (role=tutor)
        ├── Students (role=student, optional userId)
        └── Admin/Director

StudentApplications → (approve) → Students + AvailabilitySlots
TutorApplications → (approve) → Users/Tutor

AvailabilitySlots (weekly windows, timezone)
Unavailability (absolute UTC exceptions)

Rooms (capacity, equipment, location, active)

Lessons (startUtc/endUtc, format, roomId?, tutorId, studentId, status, scheduleRunId?)
Subscriptions/Packages + Ledger (idempotencyKey per lesson debit)

Conversations / ChatMessages / Attachments
SessionFeedback
ScheduleRuns (метаданные прогона генератора)
AuditLogs
```

Ключевые инварианты:

- Офлайн/hybrid **без** `roomId` → слот невалиден.
- Списание абонемента только при первом переходе в `completed` | `no_show` (ключ `debit:lesson:{id}`).
- Генератор не пишет в БД без `publish: true`; режим `draft` безопасен.

---

## 3. Пошаговая реализация

### Backend / движок

1. ✅ `src/lib/schedule/*` — коллизии, окна, suggest, generate, ledger.
2. ✅ `POST /api/schedule/suggest` — топ слотов при добавлении ученика.
3. ✅ `POST /api/schedule/generate` — горизонт до 12 мес., report + optional publish.
4. ✅ `POST /api/lessons/complete` — статус + feedback + debit + audit.
5. ✅ `GET/POST/PATCH /api/rooms`, `/api/applications` (анкета → импорт availability).
6. Прод: заменить JSON на Postgres; обернуть complete/generate publish в транзакцию.

### Планировщик

- Вход: задачи (student, tutor, subject, format, duration, count), availability, rooms, holidays.
- Алгоритм: greedy по порядку задач; пересечение окон; дискрет 15 мин; score (день, нагрузка, онлайн).
- Выход: assigned / unassigned / bottlenecks; идемпотентный draft run id.

### Frontend (уже есть база + точки расширения)

| Экран | Статус |
|-------|--------|
| Дашборд, CRM, расписание CRUD | было |
| Завершение с комментарием | было; **довести** вызов на `/api/lessons/complete` |
| Анкета заявки | LeadForm → расширить format + availability → `/api/applications` |
| Админ: rooms, tutor queue | API готовы; UI — `/dashboard/admin` |
| Classroom | заготовка + SDK hooks |
| Медиа-чат | типы attachment в Message; upload API следующий шаг |

### Виртуальный класс (контракт)

```
GET  /api/classroom/:lessonId → { token, boardSnapshot, participants }
POST /api/classroom/:lessonId/board → save snapshot
POST /api/lessons/complete → после «Завершить урок»
```

Graceful degradation: если SFU down — оставить чат + complete + feedback.

### Расширенный чат

- `attachmentType`: image | video | audio | file
- Лимиты: image ≤ 10MB, audio ≤ 25MB, video ≤ 100MB
- Превью + `<audio controls>` для voice

---

## 4. Тест-кейсы

### Расписание / коллизии

1. Два урока одного tutor с пересечением → reject.
2. Тот же кабинет, разные tutor, пересечение → reject.
3. Офлайн без room → reject.
4. Стык конец=начало, buffer=10 → reject; buffer=0 → ok.
5. Edit: ignoreLessonId не конфликтует сам с собой.
6. Suggest: только пересечение tutor∩student windows.
7. Generate count=3 при узком окне → partial unassigned + bottleneck.
8. Holiday date исключается.
9. Publish draft не меняет БД; publish true добавляет lessons + audit.

### Абонемент

1. planned→completed → lessonsLeft−1, ledger entry.
2. Повтор complete → тот же left, тот же idempotency key.
3. completed→completed → shouldDebit false.
4. Нет пакета → debit.ok false, статус урока всё равно обновляется (политика: зафиксировать урок).

### Офлайн-кабинеты

1. inactive room → collision.
2. Два offline в одном room → second fail.

### Медиа-чат (ручные)

1. image upload mime whitelist.
2. audio playback element.
3. isRead status.

---

## 5. Чек-лист запуска и миграций

1. `npm install && npm run dev`
2. Удалить старый `data/db.json` чтобы подтянуть rooms/availability seed **или** открыть любой API — `migrate()` дополнит поля.
3. Демо: `tutor@demo.ru` / `demo123`
4. `npx tsx src/lib/schedule/schedule.test.ts` — зелёные тесты движка
5. Проверка API:
   - `POST /api/schedule/suggest` с studentId=stu-1, from/to неделя
   - `POST /api/lessons/complete` { lessonId, status: "completed" }
6. Миграция на Postgres: таблицы 1:1 к типам; уникальный индекс `ledger(idempotency_key)`; exclusion constraint на lessons (tutor_id, tstzrange) при наличии btree_gist
7. Подключить LiveKit keys в env: `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
8. Object storage: `S3_BUCKET`, `S3_ENDPOINT`

---

## API шпаргалка (новые)

```
POST /api/schedule/suggest   { studentId, tutorId?, format, durationMin, fromUtc, toUtc }
POST /api/schedule/generate  { fromUtc, toUtc, tasks[], draft?, publish?, holidaysUtc[], bufferMin? }
POST /api/lessons/complete   { lessonId, status, comment?, feedback? }
GET|POST|PATCH /api/rooms
GET|POST|PATCH /api/applications  (kind?: tutor | student)
```
