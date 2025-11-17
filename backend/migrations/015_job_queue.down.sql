DROP MATERIALIZED VIEW IF EXISTS mv_host_stats;

DROP TRIGGER IF EXISTS trg_collections_updated_at ON collections;
DROP TRIGGER IF EXISTS trg_bookings_updated_at ON bookings;
DROP TRIGGER IF EXISTS trg_pricing_rules_updated_at ON pricing_rules;
DROP TRIGGER IF EXISTS trg_virtual_tours_updated_at ON virtual_tours;
DROP TRIGGER IF EXISTS trg_properties_updated_at ON properties;
DROP TRIGGER IF EXISTS trg_users_updated_at ON users;

DROP FUNCTION IF EXISTS update_updated_at();
DROP TABLE IF EXISTS job_queue;
DROP TYPE IF EXISTS job_status;
