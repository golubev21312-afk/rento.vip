DROP INDEX IF EXISTS idx_bookings_payment_intent;
ALTER TABLE bookings
  DROP COLUMN IF EXISTS payment_intent_id,
  DROP COLUMN IF EXISTS payment_status;
-- Примечание: PostgreSQL не поддерживает удаление значений из ENUM без пересоздания типа
