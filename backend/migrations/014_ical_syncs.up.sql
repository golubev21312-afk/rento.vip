-- 014: iCal синхронизация с внешними календарями (Airbnb, Booking.com)

CREATE TABLE ical_syncs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id         UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    name                VARCHAR(255) NOT NULL,   -- "Airbnb", "Booking.com"
    url                 TEXT NOT NULL,           -- URL внешнего .ics файла
    last_synced_at      TIMESTAMPTZ,
    sync_interval_hours INTEGER NOT NULL DEFAULT 6,
    enabled             BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ical_property ON ical_syncs(property_id);
-- Для cron: найти все активные синки которые пора обновить
CREATE INDEX idx_ical_due ON ical_syncs(last_synced_at)
    WHERE enabled = TRUE;
