-- 007: Бронирования
-- Ключевая защита: EXCLUDE USING gist запрещает пересекающиеся брони на уровне БД

CREATE TYPE booking_status AS ENUM (
    'pending', 'confirmed', 'cancelled', 'rejected', 'auto_rejected', 'completed'
);

CREATE TABLE bookings (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id         UUID NOT NULL REFERENCES properties(id) ON DELETE RESTRICT,
    guest_id            UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    host_id             UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    check_in            DATE NOT NULL,
    check_out           DATE NOT NULL,
    guests_count        INTEGER NOT NULL DEFAULT 1,
    base_price          NUMERIC(10,2) NOT NULL,
    discount_amount     NUMERIC(10,2) NOT NULL DEFAULT 0,
    total_price         NUMERIC(10,2) NOT NULL,
    currency            VARCHAR(3) NOT NULL DEFAULT 'USD',
    promo_code          VARCHAR(100),
    status              booking_status NOT NULL DEFAULT 'pending',
    cancellation_reason TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (check_out > check_in),
    CHECK (guests_count > 0),
    -- Предотвращение пересекающихся броней на уровне БД
    EXCLUDE USING gist (
        property_id WITH =,
        daterange(check_in, check_out, '[)') WITH &&
    ) WHERE (status NOT IN ('cancelled', 'rejected', 'auto_rejected'))
);

CREATE INDEX idx_bookings_property ON bookings(property_id, status);
CREATE INDEX idx_bookings_guest ON bookings(guest_id, status);
CREATE INDEX idx_bookings_host ON bookings(host_id, status);
CREATE INDEX idx_bookings_dates ON bookings(check_in, check_out);
-- Для cron auto-reject: pending брони старше 24h
CREATE INDEX idx_bookings_pending_created ON bookings(created_at) WHERE status = 'pending';
