-- 006: Ценовые правила (динамическое ценообразование)

CREATE TYPE pricing_rule_type AS ENUM ('weekend', 'season', 'lastminute', 'earlybird', 'occupancy');

CREATE TABLE pricing_rules (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id  UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    type         pricing_rule_type NOT NULL,
    modifier_pct NUMERIC(6,2) NOT NULL,    -- e.g. 20 = +20%, -15 = -15%
    conditions   JSONB NOT NULL DEFAULT '{}', -- {"days_of_week":[6,7], "months":[7,8], "days_before":3}
    active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_pricing_rules_property ON pricing_rules(property_id) WHERE active = TRUE;
