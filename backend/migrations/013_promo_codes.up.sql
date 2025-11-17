-- 013: Промокоды и скидки

CREATE TYPE promo_type AS ENUM ('percent', 'fixed');

CREATE TABLE promo_codes (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    host_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    property_id UUID REFERENCES properties(id) ON DELETE CASCADE, -- NULL = для всех объектов хоста
    code        VARCHAR(50) NOT NULL UNIQUE,
    type        promo_type NOT NULL,
    value       NUMERIC(10,2) NOT NULL CHECK (value > 0),
    max_uses    INTEGER,                    -- NULL = безлимитный
    uses_count  INTEGER NOT NULL DEFAULT 0,
    valid_from  TIMESTAMPTZ NOT NULL,
    valid_until TIMESTAMPTZ NOT NULL,
    min_nights  INTEGER NOT NULL DEFAULT 1,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (valid_until > valid_from)
);

CREATE INDEX idx_promo_codes_host ON promo_codes(host_id);
CREATE INDEX idx_promo_codes_code ON promo_codes(code);
-- Индекс по датам для быстрой фильтрации активных промокодов (NOW() нельзя в WHERE предикате)
CREATE INDEX idx_promo_codes_active ON promo_codes(valid_from, valid_until);
