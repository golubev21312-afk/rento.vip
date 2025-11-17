-- 010: Отзывы (только после completed бронирования)

CREATE TABLE reviews (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id     UUID NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
    guest_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    property_id    UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    rating         INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    cleanliness    INTEGER NOT NULL CHECK (cleanliness BETWEEN 1 AND 5),
    location_score INTEGER NOT NULL CHECK (location_score BETWEEN 1 AND 5),
    value_score    INTEGER NOT NULL CHECK (value_score BETWEEN 1 AND 5),
    body           TEXT NOT NULL,
    host_reply     TEXT,
    replied_at     TIMESTAMPTZ,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reviews_property ON reviews(property_id, created_at DESC);
CREATE INDEX idx_reviews_guest ON reviews(guest_id);

-- Триггер: пересчитывать рейтинг объекта после каждого отзыва
CREATE OR REPLACE FUNCTION update_property_rating()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE properties SET
        rating = (
            SELECT ROUND(AVG(rating)::numeric, 2)
            FROM reviews WHERE property_id = NEW.property_id
        ),
        review_count = (
            SELECT COUNT(*) FROM reviews WHERE property_id = NEW.property_id
        )
    WHERE id = NEW.property_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_property_rating
AFTER INSERT OR UPDATE ON reviews
FOR EACH ROW EXECUTE FUNCTION update_property_rating();
