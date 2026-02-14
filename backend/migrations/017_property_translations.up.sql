-- Миграция 017: добавить колонку translations (JSONB) в properties
-- Структура: {"en": {"title": "...", "description": "..."}, "de": {...}}
-- Базовый язык (ru) хранится в title/description columns как прежде.

ALTER TABLE properties ADD COLUMN translations JSONB NOT NULL DEFAULT '{}';
