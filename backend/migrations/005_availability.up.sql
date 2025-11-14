-- 005: Доступность объектов по датам

CREATE TYPE availability_source AS ENUM ('manual', 'ical', 'booking');

CREATE TABLE property_availability (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id    UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    date           DATE NOT NULL,
    is_blocked     BOOLEAN NOT NULL DEFAULT TRUE,
    price_override NUMERIC(10,2),          -- переопределяет base price если задано
    source         availability_source NOT NULL DEFAULT 'manual',
    UNIQUE (property_id, date)
);

CREATE INDEX idx_availability_property_date ON property_availability(property_id, date);
CREATE INDEX idx_availability_blocked ON property_availability(property_id, date) WHERE is_blocked = TRUE;
