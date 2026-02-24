# Фаза 04 — Поиск, 360° Туры, Цены, iCal

## Полнотекстовый поиск

`GET /api/search?q=берлин+квартира`

```sql
WHERE to_tsvector('russian', title || ' ' || description || ' ' || city)
      @@ to_tsquery('russian',
           regexp_replace(query, '\s+', ':* & ', 'g') || ':*')
ORDER BY
    ts_rank_cd(...) + 0.1 * ts_rank_cd(city_vector, tsq) DESC
```

`regexp_replace` добавляет `:*` к каждому слову — поиск по префиксу: "бер" найдёт "Берлин". Location boost `0.1` поднимает результаты с совпадением в поле `city`.

**Голосовой ввод** (`useVoiceSearch`) — Web Speech API, результат подставляется в строку поиска. Поддерживается в Chrome/Edge, не работает в Firefox/Safari.

---

## 360° Туры

Формат панорамы — equirectangular (соотношение сторон 2:1, минимум 2048px по ширине).

**Загрузка:**
```
image.Decode → проверить width/height
→ ratio 1.9–2.1 (допуск ±5%)
→ storage/uploads/tours/<uuid>.jpg
→ INSERT/UPDATE virtual_tours
```

**Hotspots** — JSONB массив в `virtual_tours.hotspots`:
```json
{"pitch": -10.5, "yaw": 45.0, "title": "Гостиная", "icon": "info"}
```
Хозяин добавляет hotspot из текущего направления взгляда Pannellum (`getYaw()`, `getPitch()`). Координаты сохраняются через `PATCH /api/properties/:id/tour/hotspots`.

**Pannellum** подключён через CDN в `index.html`. Инициализируется через `window.pannellum` с lazy-типом чтобы не конфликтовать с TypeScript.

---

## Pricing Rules — стекинг

Правила: `weekend`, `season`, `lastminute`, `earlybird`, `occupancy`.

При расчёте цены правила **перемножаются**, не суммируются:
```go
dayPrice := basePrice
for _, rule := range matchingRules {
    dayPrice *= (1 + rule.ModifierPct / 100)
}
```

Пример: base 100$, weekend +20%, season +15% → `100 × 1.20 × 1.15 = 138$`.

При создании/удалении правил инвалидируется кэш каталога: `cache.DeleteByPrefix("properties:list:")`.

---

## iCal — экспорт и импорт

**Экспорт** `GET /api/properties/:id/calendar.ics` — blocked_dates группируются в VEVENT блоки → RFC 5545. Последовательные даты объединяются в один VEVENT. Подключается в любой внешний календарь (Airbnb, Booking.com).

**Импорт** — хост добавляет URL внешнего .ics:
- `LimitReader 1MB` и `timeout 30s` защищают от злоупотреблений
- `INSERT ... ON CONFLICT DO UPDATE SET source='ical'` — идемпотентен, повторный импорт не дублирует даты
- Внешний iCal перезаписывает только `source='ical'` даты, не трогает брони

**Cron** — горутина `icalSvc.RunSyncCron(ctx, 6h)` стартует при запуске сервера. Выбирает синки где `last_synced_at < NOW() - 6h AND enabled = true`.

---

## Мультивалютность

`GET /api/currencies` — курсы через `exchangerate-api.com`, TTL 1 час (in-memory). При ошибке внешнего API — встроенные fallback rates (10 валют: USD, EUR, RUB, GBP, CNY, JPY, AED, TRY, THB, IDR).

Конвертация через USD как базовую валюту:
```ts
convert = (amount, from = 'USD') =>
  Math.round((amount / rates[from]) * rates[userCurrency] * 100) / 100
```

Выбранная валюта сохраняется в localStorage через Zustand `persist`.
