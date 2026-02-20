# Фаза 03 — Объекты: CRUD, Inline Edit, Фото

## Property Model

Ключевые поля таблицы `properties`:

| Поле | Тип | Назначение |
|---|---|---|
| `slug` | VARCHAR UNIQUE | URL-идентификатор, `gosimple/slug` + суффикс UUID |
| `amenities` | JSONB | `{"wifi":true,"pool":true}`, GIN индекс для фильтрации |
| `instant_book` | BOOL | Если `true` — бронь сразу `confirmed`, иначе `pending` |
| `status` | ENUM | `active/draft/deleted`, partial index `WHERE status='active'` |
| `archived_at` | TIMESTAMPTZ | NULL = активный. Архив скрывает из каталога без удаления |
| `translations` | JSONB | Переводы title/description для en/de (базовый язык — ru) |

---

## Каталог — фильтрация и пагинация

`GET /api/properties` поддерживает:
- Cursor pagination по `created_at DESC` (стабильно при вставке новых объектов)
- `?bbox=minLat,minLng,maxLat,maxLng` — geo-фильтр для карты
- `?q=текст` — FTS поиск
- `?type=apartment` — тип жилья
- `?min_price=50&max_price=200` — диапазон цен
- `?amenities=wifi,pool` — фильтр по удобствам
- `?lang=en` — overlay перевода через `applyTranslation()`

Список кэшируется 60 секунд: `cache.SetJSON("properties:list:<hash>", data, 60s)`. Инвалидируется при любом изменении объекта: `cache.DeleteByPrefix("properties:list:")`.

---

## Фото — обработка

```
POST /api/properties/:id/photos  (multipart, до 10 файлов)
→ magic bytes check (JPEG / PNG / WebP)
→ imaging.Resize(1200px по ширине, Lanczos)
→ thumbnail imaging.Fill(400, 300, Center, Lanczos)
→ blurhash из thumbnail (bbrks/go-blurhash)
→ storage/uploads/photos/<uuid>_orig.jpg
→                           <uuid>_thumb.jpg
→ INSERT INTO property_photos (url, thumbnail_url, blurhash, sort_order, is_cover)
```

**Blurhash** — компактная (~30 символов) строка, представляющая размытое превью. Показывается пока загружается полное фото. Генерируется на сервере из thumbnail.

**Порядок фото** — `PATCH /api/properties/:id/photos/reorder` принимает `[{id, sort_order}]`, batch UPDATE в транзакции.

---

## Inline Edit

Редактирование полей объекта без перезагрузки страницы. `useInlineEdit` хук управляет состоянием редактирования каждого поля. PATCH принимает только whitelist полей. После сохранения инвалидирует кэш каталога.

---

## Карты — Leaflet + OpenStreetMap

Leaflet v1.9 + тайлы OpenStreetMap. Без регистрации и токенов.

Bbox из видимой области карты передаётся в `?bbox=minLat,minLng,maxLat,maxLng`. Сервер делает PostgreSQL geo-запрос через GIST индекс. Кластеризация маркеров при zoom-out через `leaflet.markercluster`.

---

## Демо-данные

`backend/seeds/demo.sql` — 15 объектов в 10 странах, 7 пользователей.

```
make seed-demo   # залить
make seed-reset  # сбросить
```

Демо-аккаунты:
- Host: `ivan@demo.rentfolio` / `password123`
- Host: `anna@demo.rentfolio` / `password123`
- Guest: `guest6@demo.rentfolio` / `password123`
