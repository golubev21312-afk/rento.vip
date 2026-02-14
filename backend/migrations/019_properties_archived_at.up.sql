-- 019_properties_archived_at: поле archived_at для мягкого архивирования объектов
ALTER TABLE properties ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ NULL;
