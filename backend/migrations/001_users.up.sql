-- 001: Таблица пользователей

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE user_role AS ENUM ('guest', 'host', 'admin');
CREATE TYPE verification_status AS ENUM ('none', 'pending', 'verified', 'rejected');

CREATE TABLE users (
    id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email                    VARCHAR(255) NOT NULL UNIQUE,
    password                 VARCHAR(255) NOT NULL,
    role                     user_role NOT NULL DEFAULT 'guest',
    name                     VARCHAR(255) NOT NULL DEFAULT '',
    phone                    VARCHAR(50),
    avatar_url               TEXT,
    verified                 BOOLEAN NOT NULL DEFAULT FALSE,
    verify_token             VARCHAR(255),
    verify_token_expires_at  TIMESTAMPTZ,
    reset_token              VARCHAR(255),
    reset_token_expires_at   TIMESTAMPTZ,
    guest_verification_status verification_status NOT NULL DEFAULT 'none',
    guest_rating             NUMERIC(3,2),
    review_count             INTEGER NOT NULL DEFAULT 0,
    locale                   VARCHAR(10) NOT NULL DEFAULT 'ru',
    timezone                 VARCHAR(50) NOT NULL DEFAULT 'Europe/Moscow',
    push_subscription        JSONB,
    created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_verify_token ON users(verify_token) WHERE verify_token IS NOT NULL;
