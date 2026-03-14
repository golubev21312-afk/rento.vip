-- Добавляем новый статус в ENUM
ALTER TYPE booking_status ADD VALUE IF NOT EXISTS 'pending_payment' BEFORE 'pending';

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS payment_intent_id TEXT,
  ADD COLUMN IF NOT EXISTS payment_status    TEXT NOT NULL DEFAULT 'unpaid';

-- payment_status: unpaid | processing | paid | refunded

CREATE INDEX IF NOT EXISTS idx_bookings_payment_intent
  ON bookings(payment_intent_id)
  WHERE payment_intent_id IS NOT NULL;
