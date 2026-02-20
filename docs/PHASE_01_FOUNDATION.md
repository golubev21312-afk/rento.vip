# Фаза 01 — Фундамент

## Монорепо

```
/rent
├── backend/    Go API (Fiber v3, :8080)
├── workers/    PHP 8.4, PostgreSQL polling
├── frontend/   React 18 + Vite 5 (:5173)
├── nginx/      Production proxy
└── .env        Переменные окружения (не в git)
```

Все три части читают общий `.env` из корня. `workers/config.php` подключает `../.env`.

---

## Go Backend

Слои строго изолированы: **handler → service → repository**.

- **Handler** — разбор запроса + форматирование ответа. Никакой бизнес-логики.
- **Service** — бизнес-логика и валидация.
- **Repository** — параметризованные SQL запросы через pgx. Только DML.

Middleware-цепочка:
```
Recover → CORS → RequestLogger → JWTAuth → RoleGuard → Handler
```

**JWTAuth** — Bearer токен из заголовка → проверка подписи HMAC-SHA256 → `SELECT EXISTS` из `jwt_blacklist`. Кладёт `user_id`, `user_role`, `token_jti`, `token_exp` в Locals.

**RoleGuard** — читает `user_role` из Locals, возвращает 403 если роль не в списке разрешённых.

**RateLimit** — in-memory bucket per IP через `sync.Map`. При рестарте сбрасывается — это приемлемо для защиты от автоматических атак.

**RequestLogger** — генерирует UUID `request_id`, логирует method/path/status/latency/ip через zap.

> Fiber v3: route-level middleware не работает. Только group middleware:
> `api.Group("/path", middleware.JWTAuth(...))`

---

## База данных — ключевые решения

**EXCLUDE USING gist** (миграция 007) — защита от пересекающихся бронирований на уровне PostgreSQL. Атомарна: если два запроса придут одновременно, только один пройдёт. Требует расширение `btree_gist`.

**GIN FTS индекс** (миграция 002) — полнотекстовый поиск через `to_tsvector('russian', title || description || city)`. Ранжирование `ts_rank_cd`. Без pgvector.

**GIST geo индекс** (миграция 002) — bbox-запросы для карты через `point(lat, lng)`.

**Триггер рейтинга** (миграция 010) — `AFTER INSERT OR UPDATE ON reviews` пересчитывает `rating` и `review_count` в `properties`. Консистентность без отдельных джобов.

**Materialized view `mv_host_stats`** (миграция 015) — агрегаты для аналитики хоста. Обновляется `REFRESH MATERIALIZED VIEW CONCURRENTLY` раз в час. `CONCURRENTLY` не блокирует чтение, требует уникальный индекс.

---

## Кэш и очередь без Redis

| Было (Redis) | Postgres |
|---|---|
| Кэш ответов | In-memory TTL map (`internal/cache`) |
| JWT Blacklist | Таблица `jwt_blacklist` в PostgreSQL |
| Очередь задач | Таблица `job_queue` в PostgreSQL |

**In-memory cache** — TTL map с `sync.RWMutex`. При рестарте сбрасывается, данные загружаются из PostgreSQL заново. Методы: `SetJSON`, `GetJSON`, `DeleteByPrefix`.

**JWT Blacklist** — `jti` VARCHAR PRIMARY KEY, поиск по B-Tree индексу мгновенный. CleanupWorker удаляет записи с истёкшим `expires_at`.

**Job queue** — `SELECT FOR UPDATE SKIP LOCKED` гарантирует атомарный захват задачи одним воркером. Retry с backoff, `max_attempts = 3`.

---

## PHP Workers

`bootstrap.php` — polling-цикл:

1. `SELECT FOR UPDATE SKIP LOCKED` → взять одну `pending` задачу
2. Если очередь пуста → `sleep(1)` → повтор
3. `UPDATE status='processing', attempts++`
4. Dispatch к воркеру по типу задачи
5. Успех → `status='done'`
6. Ошибка с попытками → `status='pending', run_at += backoff`
7. Попытки исчерпаны → `status='failed', error_message = ...`

Типы задач: `email` (PHPMailer + Twig), `push` (VAPID Web Push), `notify` (INSERT в notifications), `cleanup` (jwt_blacklist + старые записи).

---

## Frontend

```
src/
├── api/          axios instance + типизированные функции
├── store/        authStore, uiStore, chatStore, notifStore, currencyStore
├── animations/   Framer Motion variants (pageVariants, cardVariants, modalVariants)
├── hooks/        useAuth, useWS, useInlineEdit, useVoiceSearch
├── i18n/         react-i18next, namespace: common
└── styles/       CSS custom properties, globals, animations
```

**Dark Mode** — CSS `var(--color-*)`, переключается через `data-theme="dark"` на `<html>`. Все CSS variables автоматически следуют.

**i18n** — каждый UI-текст через `t('key')`. Динамические массивы в `useMemo([t])`. Три локали: ru / en / de. Дата/время через `toLocaleString(i18n.language)`.

**Анимации** — Framer Motion variants для появления/исчезновения компонентов. CSS transitions для hover/focus. `AnimatePresence` обязателен при условном рендере. `prefers-reduced-motion` отключает анимации.

---

## Nginx (Production)

```
/api/*      → proxy Go :8080 (keepalive connections)
/ws/*       → WebSocket upgrade, timeout 3600s
/uploads/*  → static files, expires 30d, .php/.sh → 403
/assets/*   → JS/CSS с хешом, expires 1y
/*          → SPA fallback (index.html)
```

CSP, X-Frame-Options, X-Content-Type-Options — на все запросы.
