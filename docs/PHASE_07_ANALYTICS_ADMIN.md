# Фаза 07 — Аналитика, Admin, Полировка

## Host Analytics

`GET /api/analytics/host` — доступен role=host и role=admin.

Метрики:
- Доход по 12 месяцам (AreaChart, Recharts)
- Бронирования по статусам (BarChart, Recharts)
- Топ 5 объектов по доходу (таблица)
- KPI: доход месяца, количество бронирований, средний рейтинг, response rate, occupancy rate (30 дней), активные объекты

**Response rate** — процент броней с action (`confirm`/`reject`) к общему числу запросов.

**Occupancy rate** — процент заблокированных/забронированных дней к общему числу дней за последние 30 дней.

Данные агрегируются из `mv_host_stats` (materialized view, обновляется раз в час) + live запросы для месячных показателей.

---

## Admin Panel

3 вкладки:

**Пользователи** — таблица с ролями, статусом верификации. Смена роли через `PATCH /api/admin/users/:id/status`. Approve/reject верификации гостей.

**Объекты** — таблица с `verification_status`. Approve/reject верификации объектов.

**Верификации** — pending объекты и pending гости в одном месте для удобства модерации.

После каждой мутации — `queryClient.invalidateQueries` для актуализации данных.

---

## SEO

**JSON-LD** в `PropertyDetail.tsx` — `LodgingBusiness` schema: name, description, image, address, geo, priceRange, aggregateRating. Индексируется поисковиками через `<script type="application/ld+json">`.

**Sitemap** `GET /sitemap.xml` — активные объекты с slug и `updated_at`, до 5000 записей. Генерируется при каждом запросе — актуальность важнее кэширования.

---

## CleanupWorker

PHP CleanupWorker периодически:
- `DELETE FROM jwt_blacklist WHERE expires_at < NOW()` — таблица не растёт бесконечно
- `DELETE FROM job_queue WHERE status='done' AND created_at < NOW() - INTERVAL '7 days'` — очистка выполненных задач
