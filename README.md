# RentFolio

**RU** — Премиальная платформа аренды недвижимости: квартиры, виллы, коттеджи, отели по всему миру.
**EN** — Premium property rental platform: apartments, villas, cottages and hotels worldwide.

---

## О проекте / About

**RU**
RentFolio — production-ready платформа аренды жилья с акцентом на UX и живые анимации. Голосовой поиск, динамическое ценообразование, 360° туры, iCal-синхронизация с Airbnb/Booking.com, чат в реальном времени, аналитика для хостов, мультивалютность и три языка.

**EN**
RentFolio is a production-ready rental platform focused on UX and smooth animations. Voice search, dynamic pricing, 360° virtual tours, iCal sync with Airbnb/Booking.com, real-time chat, host analytics, multi-currency support and three languages.

---

## Стек / Tech Stack

| Слой / Layer | Технология / Technology |
|---|---|
| API | Go 1.22 + Fiber v3 |
| База данных | PostgreSQL 17 + pgx/v5 |
| Миграции | golang-migrate v4 (22 миграции) |
| Платежи | Stripe Checkout Session + Webhooks |
| Кэш | In-memory TTL map (без Redis) |
| Auth | JWT (access 15min + refresh cookie 30d) |
| Изображения | disintegration/imaging (WebP, blurhash) |
| iCal | arran3/golang-ical |
| PDF | chromedp (headless Chrome) |
| Workers | PHP 8.4 + PHPMailer + Web Push (VAPID) |
| Frontend | React 18 + Vite 5 + TypeScript 5 |
| State | TanStack Query v5 + Zustand v4 |
| Анимации | Framer Motion v11 |
| Карты | Leaflet v1.9 + OpenStreetMap |
| Графики | Recharts v2 |
| i18n | react-i18next (ru / en / de) |
| Формы | React Hook Form v7 + Zod v3 |

---

## Запуск / Getting Started

### Требования / Requirements

- Go 1.22+
- PostgreSQL 17
- Node.js 20+
- PHP 8.4 (Laravel Herd)

### Backend

```bash
cd backend

# Копируем конфиг
cp .env.example .env
# Заполняем DB_URL, JWT_SECRET, SMTP и другие переменные

# Применяем миграции
go run scripts/migrate/main.go up

# Запускаем сервер
go build -o srv.exe ./cmd/server/
./srv.exe
# API доступен на http://localhost:8080
```

### Workers (PHP)

```bash
cd workers
composer install
# Заполняем config.php (DB DSN, SMTP, VAPID ключи)
start.bat        # Windows
# или: php bootstrap.php
```

### Frontend

```bash
cd frontend
npm install

# Копируем env
cp .env.example .env.local
# VITE_API_URL=http://localhost:8080/api

npm run dev
# http://localhost:5173
```

---

## Архитектура / Architecture

```
handler → service → repository
```

```
/rent
├── backend/
│   ├── cmd/server/        # точка входа, все роуты
│   ├── internal/
│   │   ├── handlers/      # HTTP handlers
│   │   ├── services/      # бизнес-логика
│   │   ├── repository/    # SQL через pgx
│   │   └── models/        # Go structs
│   └── migrations/        # 001–019 SQL миграции
├── workers/               # PHP polling: email, push, cleanup
├── frontend/
│   ├── src/
│   │   ├── api/           # axios + типизированные хуки
│   │   ├── components/    # UI компоненты
│   │   ├── pages/         # страницы
│   │   ├── store/         # Zustand stores
│   │   └── styles/        # CSS design tokens
│   └── public/locales/    # переводы ru/en/de
└── docs/                  # FRONTEND_REDESIGN.md, фазы
```

---

## Возможности / Features

### Для гостей / For Guests
- Каталог с масонри-сеткой и бесконечной прокруткой
- Голосовой поиск (Web Speech API) + полнотекстовый поиск (tsvector GIN)
- Фильтры: город, тип, цена, удобства, вместимость
- Карта объектов (Leaflet)
- 360° виртуальный тур
- Бронирование: Instant Book или Request
- Оплата через Stripe Checkout (тестовый режим)
- Промокоды и расчёт цены по ночам
- Wishlist-коллекции с публичными ссылками
- Чат с хозяином в реальном времени (WebSocket)
- Мультивалютность (USD, EUR, RUB, GBP, JPY и другие)
- PWA — устанавливается на телефон, работает offline

### Для хостов / For Hosts
- Создание и inline-редактирование объектов прямо на странице
- Drag-and-drop галерея с сортировкой
- Динамическое ценообразование (weekend, сезон, last minute)
- iCal синхронизация с Airbnb/Booking.com
- Управление промокодами
- PDF-ваучеры бронирований
- Аналитика: occupancy rate, выручка, конверсия
- Верификация объекта (badge)

### Администрирование / Admin
- Панель управления пользователями и объектами
- Верификация документов
- Платформенная статистика

---

## Схема БД / Database Schema

19 миграций PostgreSQL 17:

| # | Таблица | Описание |
|---|---|---|
| 001 | users | роли, push-подписки, верификация |
| 002 | properties | slug, JSONB amenities, FTS GIN, GIST geo |
| 003 | property_photos | blurhash, sort_order, is_cover |
| 004 | virtual_tours | hotspots JSONB, Pannellum |
| 005 | availability | цены по датам, iCal источник |
| 006 | pricing_rules | weekend/season/lastminute модификаторы |
| 007 | bookings | EXCLUDE USING gist (нет пересечений дат) |
| 008 | conversations | хост ↔ гость |
| 009 | messages | cursor pagination |
| 010 | reviews | 4 субрейтинга, ответ хоста |
| 011 | notifications | partial index WHERE read_at IS NULL |
| 012 | collections | wishlist + share_token UUID |
| 013 | promo_codes | percent/fixed, min_nights, max_uses |
| 014 | ical_syncs | внешние календари |
| 015 | job_queue | FOR UPDATE SKIP LOCKED + mv_host_stats |
| 016 | jwt_blacklist | отзыв токенов при logout |
| 017 | translations | JSONB overlay (en/de) |
| 018–019 | archived_at | мягкое удаление броней и объектов |
| 020–021 | (reserved) | — |
| 022 | payment_fields | payment_intent_id, payment_status, ENUM pending_payment |

---

## API — ключевые эндпоинты / Key Endpoints

```
POST  /api/auth/login|register|refresh|logout
GET   /api/properties              каталог с FTS, bbox, cursor
GET   /api/properties/:slug        детальная страница
GET   /api/property-reviews/:id    публичные отзывы объекта
POST  /api/bookings                создать бронь
GET   /api/me/bookings             мои бронирования
GET   /api/conversations           список диалогов
WS    /api/ws/:convId              чат (JWT в первом фрейме)
GET   /api/analytics/host          аналитика хоста
GET   /api/currencies              курсы валют (TTL 1h)
GET   /sitemap.xml                 динамический sitemap
POST  /api/payments/checkout       создать Stripe Checkout Session
POST  /api/payments/webhook        Stripe webhook (без JWT)
GET   /api/payments/:id/status     статус оплаты бронирования
```

---

## Демо / Demo

```
Хост:  ivan@demo.rentfolio / password123
Хост:  anna@demo.rentfolio / password123
Гость: guest6@demo.rentfolio / password123

Промокоды: WELCOME10 (10%), SUMMER20 (20%), FLAT50 ($50 скидка)
```

---

## Известные баги при разработке / Notable Bugs During Development

За время разработки встретился ряд нетривиальных проблем:

**Fiber v3 — перехват middleware по prefix**
`api.Group("/properties", JWTAuth)` перехватывал ВСЕ запросы к `/properties/*`, включая публичные роуты зарегистрированные до этой группы. Порядок регистрации не имеет значения — только prefix. Решение: использовать отдельный prefix для публичных роутов (`/property-reviews/:id` вместо `/properties/:id/reviews`).

**react-day-picker v9 — локализация**
В v9 убрали прямую интеграцию с date-fns локалями. Prop `locale` перестал влиять на названия месяцев и дней. Фикс: кастомные `formatters` через нативный `Intl` API (`toLocaleString`).

**TanStack Query — смешивание кэша между пользователями**
При logout queryClient не сбрасывался, данные предыдущего пользователя оставались в кэше. Решение: `queryClient.clear()` при logout + `user.id` в queryKey.

**Axios interceptor — редирект незалогиненных**
При 401 ответе на публичных страницах перехватчик пытался обновить токен и редиректил на `/login` даже если пользователь никогда не авторизовывался. Фикс: проверка `!getAccessToken()` перед попыткой refresh.

**PostgreSQL — UUID vs text в prepared statements**
`WHERE user_id != ''` для UUID колонки вызывал ошибку типизации. Решение: `WHERE $1::uuid IS NULL OR user_id != $1::uuid` с передачей `nil` вместо пустой строки.

**server.exe — блокировка процесса Windows**
При пересборке бинарника `server.exe` Windows блокировал файл запущенным процессом. Решение: собирать под именем `srv.exe`.

---

## Улучшения / Potential Improvements

Платформа production-ready, но ряд направлений можно развить:

### Производительность / Performance
- [ ] Redis для кэша вместо in-memory (горизонтальное масштабирование)
- [ ] CDN для изображений (Cloudflare R2 / S3)
- [ ] Edge caching для каталога
- [ ] Database read replicas

### Функциональность / Features
- [ ] Мобильное приложение (React Native)
- [ ] AI-рекомендации объектов на основе истории просмотров
- [ ] Интеграция с Google Maps / Яндекс.Карты
- [ ] Система оценки гостей хостами (двустороннее рецензирование)
- [ ] Групповые скидки (длительная аренда 7+ / 30+ ночей)
- [ ] Страхование бронирований

### Технический долг / Tech Debt
- [ ] Go unit и integration тесты (покрытие > 70%)
- [ ] E2E тесты (Playwright)
- [ ] OpenAPI 3.0 спецификация
- [ ] GitHub Actions CI/CD pipeline
- [ ] Docker Compose для локальной разработки

### UX / Design
- [ ] Pannellum 360° тур (сейчас секция есть, viewer подключается через CDN)
- [ ] Карта с кластеризацией маркеров
- [ ] Сравнение объектов бок о бок
- [ ] История поиска

---

## Платёжная система / Payment System

**RU** Интегрирован Stripe Checkout (тестовый режим). Флоу: гость создаёт бронь → статус `pending_payment` → оплата через Stripe → webhook обновляет статус на `paid` → хост подтверждает. Поддерживается возврат средств при отмене оплаченной брони.

Настройка: добавить `STRIPE_SECRET_KEY` и `STRIPE_WEBHOOK_SECRET` в `backend/.env`. Без ключей эндпоинт возвращает 503.

**EN** Stripe Checkout integration (test mode). Flow: guest creates booking → status `pending_payment` → pay via Stripe → webhook sets `paid` → host confirms. Refunds supported on cancellation.

Setup: add `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` to `backend/.env`. Without keys the endpoint returns 503.

Документация: [`docs/PAYMENT_INTEGRATION.md`](docs/PAYMENT_INTEGRATION.md)

---

## Безопасность / Security

- SQL: только параметризованные запросы pgx (нет конкатенации строк)
- JWT: access token в заголовке (15 мин), refresh в httpOnly cookie (30 дней)
- JWT Blacklist: таблица `jwt_blacklist` при logout (без Redis)
- WebSocket: JWT передаётся в первом фрейме, не в URL
- Загрузка файлов: проверка magic bytes, whitelist расширений, рандомные имена
- Rate limiting: 100 req/min публичные, 30/min auth endpoints
- CORS: только разрешённый frontend origin
- Ownership check: перед каждой мутацией объекта/брони

---

## Лицензия / License

MIT

---

*RentFolio — Build Something Legendary*
*Go • React • PostgreSQL 17 • PHP 8.4*
