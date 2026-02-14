-- 021: Каскадное удаление пользователей — меняем RESTRICT на CASCADE для bookings
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_guest_id_fkey;
ALTER TABLE bookings ADD CONSTRAINT bookings_guest_id_fkey
    FOREIGN KEY (guest_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_host_id_fkey;
ALTER TABLE bookings ADD CONSTRAINT bookings_host_id_fkey
    FOREIGN KEY (host_id) REFERENCES users(id) ON DELETE CASCADE;
