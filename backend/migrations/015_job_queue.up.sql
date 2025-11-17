-- 015: Очередь задач для PHP Workers (email, push, cleanup, embedding)

CREATE TYPE job_status AS ENUM ('pending', 'processing', 'done', 'failed');

CREATE TABLE job_queue (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type          VARCHAR(100) NOT NULL,  -- 'email', 'push', 'notify', 'cleanup', 'embedding'
    payload       JSONB NOT NULL DEFAULT '{}',
    status        job_status NOT NULL DEFAULT 'pending',
    attempts      INTEGER NOT NULL DEFAULT 0,
    max_attempts  INTEGER NOT NULL DEFAULT 3,
    run_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    locked_at     TIMESTAMPTZ,           -- когда воркер захватил задачу
    error_message TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_jobs_pending ON job_queue(run_at) WHERE status = 'pending';
CREATE INDEX idx_jobs_failed ON job_queue(created_at) WHERE status = 'failed';

-- Функция обновления updated_at (используется во всех таблицах с этой колонкой)
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Триггеры updated_at на все таблицы которые её имеют
CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_properties_updated_at
    BEFORE UPDATE ON properties
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_virtual_tours_updated_at
    BEFORE UPDATE ON virtual_tours
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_pricing_rules_updated_at
    BEFORE UPDATE ON pricing_rules
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_bookings_updated_at
    BEFORE UPDATE ON bookings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_collections_updated_at
    BEFORE UPDATE ON collections
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Materialized view для аналитики хоста (обновляется каждый час через cron)
CREATE MATERIALIZED VIEW mv_host_stats AS
SELECT
    p.host_id,
    p.id AS property_id,
    p.title,
    COUNT(b.id) AS total_bookings,
    COUNT(b.id) FILTER (WHERE b.status = 'completed') AS completed_bookings,
    COALESCE(SUM(b.total_price) FILTER (WHERE b.status = 'completed'), 0) AS total_revenue,
    COALESCE(AVG(b.total_price) FILTER (WHERE b.status = 'completed'), 0) AS avg_booking_value,
    p.rating,
    p.review_count
FROM properties p
LEFT JOIN bookings b ON b.property_id = p.id
WHERE p.status = 'active'
GROUP BY p.host_id, p.id, p.title, p.rating, p.review_count;

CREATE UNIQUE INDEX idx_mv_host_stats ON mv_host_stats(host_id, property_id);
