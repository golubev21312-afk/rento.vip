# Переводы и i18n

## Переводы контента объектов

Базовый язык — русский, в полях `title` / `description`. Переводы в JSONB-колонке `translations`:

```json
{
  "en": { "title": "Cozy apartment in the center", "description": "..." },
  "de": { "title": "Gemütliche Wohnung im Zentrum",  "description": "..." }
}
```

**Overlay в сервисном слое** — `GET /api/properties?lang=en`:
```
repository.GetBySlug → property со всеми полями
  → service.applyTranslation(p, "en")
      → если translations["en"].title != "" → p.Title = перевод
      → иначе → оригинал (фолбэк без 404)
```

**Обновление перевода** `PATCH /api/properties/:id/translations`:
```sql
UPDATE properties
SET translations = jsonb_set(
    COALESCE(translations, '{}'), ARRAY[$1], $2::jsonb
),  updated_at = NOW()
WHERE id = $3 AND host_id = $4
```

`jsonb_set` обновляет один языковой ключ без перезаписи остальных.

---

## Frontend i18n

**Структура файлов:**
```
public/locales/
├── ru/common.json    ← базовый язык
├── en/common.json
└── de/common.json
```

Namespace `common` загружается при старте. Дополнительные namespace (auth, property, booking...) загружаются лениво при обращении к соответствующей странице.

**Правила:**

```tsx
// 1. Все UI-тексты через t()
<h1>{t('nav.home')}</h1>

// 2. Динамические массивы — в useMemo([t])
const propertyTypes = useMemo(() => [
  { value: 'apartment', label: t('property.type.apartment') },
], [t])

// 3. Zod-схемы с кастомными сообщениями — в useMemo([t])
const schema = useMemo(() =>
  z.object({ email: z.string().email(t('validation.email')) }),
[t])

// 4. Дата/время
date.toLocaleString(i18n.language)  // не хардкодить 'ru-RU'
```

**Переключение языка** — `i18n.changeLanguage(lang)`, синхронизируется с `uiStore.locale` и сохраняется через `PATCH /api/me { locale }`.

**Добавление нового ключа** — всегда в трёх файлах одновременно: ru + en + de.
