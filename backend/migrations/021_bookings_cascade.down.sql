ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_guest_id_fkey;
ALTER TABLE bookings ADD CONSTRAINT bookings_guest_id_fkey
    FOREIGN KEY (guest_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_host_id_fkey;
ALTER TABLE bookings ADD CONSTRAINT bookings_host_id_fkey
    FOREIGN KEY (host_id) REFERENCES users(id) ON DELETE RESTRICT;
