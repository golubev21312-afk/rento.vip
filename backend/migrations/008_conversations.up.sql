-- 008: Чат — диалоги

CREATE TABLE conversations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id     UUID REFERENCES properties(id) ON DELETE SET NULL,
    booking_id      UUID REFERENCES bookings(id) ON DELETE SET NULL,
    host_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    guest_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    last_message_at TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Один диалог между host и guest по одному объекту
    UNIQUE (host_id, guest_id, property_id)
);

CREATE INDEX idx_conversations_host ON conversations(host_id, last_message_at DESC);
CREATE INDEX idx_conversations_guest ON conversations(guest_id, last_message_at DESC);
