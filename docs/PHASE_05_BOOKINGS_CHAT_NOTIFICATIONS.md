# Фаза 05 — Бронирования, Чат, Уведомления

## Booking Flow

```
POST /api/bookings
  → Рассчитать цену (base × pricing_rules)
  → Применить промокод (validate → calc discount)
  → instant_book = true  → status='confirmed' → email гостю + PDF ваучер
  → instant_book = false → status='pending'   → email хосту с запросом
```

Смена статуса через `PATCH /api/bookings/:id/status {action, reason?}`:
- `confirm` — только host/admin, только из `pending`
- `reject` — только host/admin, обязательный `reason`
- `cancel` — любой участник, из `pending` или `confirmed`

**Auto-reject cron** — горутина `booking_service.AutoRejectCron(1h)` каждый час переводит брони `pending` старше 24 часов в `auto_rejected`. Хозяин получает уведомление.

---

## Защита от двойного бронирования

```sql
EXCLUDE USING gist (
    property_id WITH =,
    daterange(check_in, check_out, '[)') WITH &&
) WHERE (status NOT IN ('cancelled', 'rejected', 'auto_rejected'))
```

Работает на уровне PostgreSQL — при одновременных запросах только один пройдёт. Конфликт возвращает pgErr.Code `23P01` → `ErrDateConflict` → HTTP 409.

---

## PDF Ваучер

`GET /api/bookings/:id/voucher.pdf?lang=ru` — chromedp рендерит HTML шаблон в PDF. Поддерживает `?lang=ru|en|de` через карту `voucherLabels`. PDF прикрепляется к email при подтверждении.

---

## Промокоды

`POST /api/promo/validate {code, property_id, nights}`:
1. Найти промокод: активен, не истёк, `uses_count < max_uses`
2. Проверить `min_nights`
3. Рассчитать скидку: `percent` (от суммы) или `fixed` (фиксированная)
4. При бронировании: `UPDATE promo_codes SET uses_count = uses_count + 1`

---

## Чат и WebSocket

WebSocket реализован на `fasthttp/websocket` напрямую — `gofiber/contrib/websocket` несовместим с Fiber v3.

**Протокол:**
```
Подключение: ws://host/api/ws/:convId

Первый фрейм (обязательно):
  → {"type":"auth","payload":{"token":"JWT"}}
  ← {"type":"auth","payload":{"status":"ok"}}

Сообщения:
  → {"type":"message","payload":{"body":"текст"}}
  ← {"type":"message","payload":{...message...}}

Служебные:
  → {"type":"typing"}
  ← {"type":"typing","payload":{"user_id":"..."}}

Ping/pong каждые 30 секунд.
```

**Hub** (`internal/websocket/hub.go`) — rooms: `convId → map[connID]conn`. Broadcast по room. JWT передаётся через первый фрейм, **не через URL** — URL логируется в access-логах.

---

## Уведомления

`NotificationService.Notify` одновременно:
1. INSERT в таблицу `notifications`
2. Web Push через VAPID (если есть `push_subscription`)
3. Broadcast через WS (если пользователь онлайн) — мгновенное обновление без polling

`GET /api/notifications` — последние 50. `POST /api/notifications/read-all` — `UPDATE SET read_at = NOW()`.
