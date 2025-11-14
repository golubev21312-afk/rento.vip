-- 004: Виртуальные 360° туры

CREATE TABLE virtual_tours (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL UNIQUE REFERENCES properties(id) ON DELETE CASCADE,
    photo_url   TEXT NOT NULL,          -- equirectangular фото (2:1 ratio)
    hotspots    JSONB NOT NULL DEFAULT '[]', -- [{pitch, yaw, title, text, icon}]
    enabled     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tours_property ON virtual_tours(property_id);
