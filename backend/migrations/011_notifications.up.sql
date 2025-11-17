-- 011: Уведомления пользователей

CREATE TABLE notifications (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type       VARCHAR(100) NOT NULL, -- 'booking_confirmed', 'new_message', 'review_reply', ...
    title      VARCHAR(255) NOT NULL,
    body       TEXT NOT NULL,
    link       VARCHAR(500),         -- URL для перехода при клике
    read_at    TIMESTAMPTZ,
    meta       JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id, created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications(user_id) WHERE read_at IS NULL;
