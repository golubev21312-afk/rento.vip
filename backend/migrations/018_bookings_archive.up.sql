-- 018_bookings_archive: поле archived_at для мягкого удаления бронирований
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ NULL;
