-- 016: JWT Blacklist — хранит JTI отозванных токенов до их истечения
-- Используется при logout и при rotation refresh-токена.

CREATE TABLE jwt_blacklist (
    jti        VARCHAR(36) PRIMARY KEY,  -- JWT ID из поля jti
    expires_at TIMESTAMPTZ NOT NULL      -- когда токен истекает (TTL из JWT)
);

-- Индекс для быстрой очистки устаревших записей CleanupWorker'ом
CREATE INDEX idx_jwt_blacklist_expires ON jwt_blacklist(expires_at);
