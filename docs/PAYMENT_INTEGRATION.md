# PAYMENT INTEGRATION — Stripe Checkout

 Провайдер: **Stripe** (тестовый режим, Checkout Session + Webhooks)


---

## Флоу оплаты

```
Гость создаёт бронь
       │
       ▼
 status: pending_payment
 payment_status: unpaid
       │
       ▼
 Нажимает «Оплатить»
 POST /api/payments/checkout
       │
       ▼
 Stripe Checkout Session → редирект на Stripe
       │
   ┌───┴───┐
   │       │
success   cancel
   │       │
   ▼       ▼
/payment  /payment
/success  /cancel
   │
   ▼
Stripe Webhook → payment_status: paid, status: pending
   │
   ▼
Хост подтверждает → status: confirmed
```

---

## Конфиг (ENV)

**backend/.env**
```env
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
APP_URL=http://localhost:5173
```

**frontend/.env**
```env
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...
```

Без ключей: `POST /api/payments/checkout` → `503 Service Unavailable`.
`configured()` проверяет `len(key) > 20` (защита от заглушки `sk_test_...`).

---

## API

```
POST /api/payments/checkout          JWT required
  Body:     { booking_id: string }
  Response: { checkout_url: string }

POST /api/payments/webhook           без JWT (Stripe-Signature)
  Response: 200 OK

GET  /api/payments/:booking_id/status  JWT required
  Response: { payment_status: "unpaid"|"processing"|"paid"|"refunded" }
```

---

## Поля в БД (миграция 022)

```sql
ALTER TYPE booking_status ADD VALUE IF NOT EXISTS 'pending_payment' BEFORE 'pending';
ALTER TABLE bookings
  ADD COLUMN payment_intent_id TEXT,
  ADD COLUMN payment_status    TEXT NOT NULL DEFAULT 'unpaid';
```

- `payment_status`: `unpaid | processing | paid | refunded`
- Начальный `status` при создании брони: `pending_payment`

---

## Тестирование

### Stripe CLI

```bash
stripe login
stripe listen --forward-to localhost:4000/api/payments/webhook
stripe trigger checkout.session.completed
stripe trigger payment_intent.payment_failed
```

### Тестовые карты

| Карта | Результат |
|---|---|
| `4242 4242 4242 4242` | Успех |
| `4000 0000 0000 9995` | Недостаточно средств |
| `4000 0025 0000 3155` | Требует 3D Secure |

Дата: любая в будущем. CVC: любые 3 цифры.
