-- 003: Фото объектов

CREATE TABLE property_photos (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id   UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    url           TEXT NOT NULL,
    thumbnail_url TEXT NOT NULL DEFAULT '',
    webp_url      TEXT NOT NULL DEFAULT '',
    blurhash      VARCHAR(100) NOT NULL DEFAULT '',
    sort_order    INTEGER NOT NULL DEFAULT 0,
    is_cover      BOOLEAN NOT NULL DEFAULT FALSE,
    caption       VARCHAR(500),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_photos_property ON property_photos(property_id, sort_order);
CREATE INDEX idx_photos_cover ON property_photos(property_id) WHERE is_cover = TRUE;
