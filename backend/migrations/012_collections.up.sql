-- 012: Wishlist-коллекции

CREATE TABLE collections (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name        VARCHAR(255) NOT NULL,
    is_public   BOOLEAN NOT NULL DEFAULT FALSE,
    share_token UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE collection_items (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    collection_id UUID NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    property_id   UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    sort_order    INTEGER NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (collection_id, property_id)
);

CREATE INDEX idx_collections_user ON collections(user_id);
CREATE INDEX idx_collections_share ON collections(share_token) WHERE is_public = TRUE;
CREATE INDEX idx_collection_items ON collection_items(collection_id, sort_order);
