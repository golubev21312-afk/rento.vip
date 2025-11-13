-- 002: Объекты аренды
-- Поиск: полнотекстовый (tsvector GIN) + геопоиск (GIST point)
-- AI/векторный поиск (pgvector) исключён из стека

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TYPE property_type AS ENUM ('apartment', 'villa', 'hotel', 'cottage', 'hostel', 'office');
CREATE TYPE property_status AS ENUM ('active', 'inactive', 'deleted');
CREATE TYPE cancellation_policy AS ENUM ('flexible', 'moderate', 'strict');
CREATE TYPE property_verification AS ENUM ('none', 'pending', 'verified', 'rejected');

CREATE TABLE properties (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    host_id              UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type                 property_type NOT NULL,
    title                VARCHAR(255) NOT NULL,
    slug                 VARCHAR(300) NOT NULL UNIQUE,
    description          TEXT NOT NULL DEFAULT '',
    price_per_night      NUMERIC(10,2) NOT NULL,
    currency             VARCHAR(3) NOT NULL DEFAULT 'USD',
    capacity             INTEGER NOT NULL DEFAULT 1,
    bedrooms             INTEGER NOT NULL DEFAULT 1,
    bathrooms            INTEGER NOT NULL DEFAULT 1,
    area_sqm             NUMERIC(8,2),
    lat                  NUMERIC(10,7) NOT NULL,
    lng                  NUMERIC(10,7) NOT NULL,
    city                 VARCHAR(255) NOT NULL DEFAULT '',
    address              TEXT NOT NULL DEFAULT '',
    country              VARCHAR(100) NOT NULL DEFAULT '',
    amenities            JSONB NOT NULL DEFAULT '[]',
    rules                JSONB NOT NULL DEFAULT '{}',
    cancellation_policy  cancellation_policy NOT NULL DEFAULT 'flexible',
    instant_book         BOOLEAN NOT NULL DEFAULT FALSE,
    verification_status  property_verification NOT NULL DEFAULT 'none',
    status               property_status NOT NULL DEFAULT 'active',
    rating               NUMERIC(3,2),
    review_count         INTEGER NOT NULL DEFAULT 0,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Быстрый каталог только активных объектов
CREATE INDEX idx_properties_active_city ON properties(city) WHERE status = 'active';
CREATE INDEX idx_properties_host ON properties(host_id);
CREATE INDEX idx_properties_type ON properties(type) WHERE status = 'active';
CREATE INDEX idx_properties_price ON properties(price_per_night) WHERE status = 'active';
-- Геопоиск (bbox запросы для карты)
CREATE INDEX idx_properties_location ON properties USING GIST (point(lat, lng));
-- Полнотекстовый поиск (title + description + city)
CREATE INDEX idx_properties_fts ON properties
    USING GIN (to_tsvector('russian', title || ' ' || description || ' ' || city));
-- JSONB поиск по amenities: {"wifi": true, "pool": true}
CREATE INDEX idx_properties_amenities ON properties USING GIN (amenities);
