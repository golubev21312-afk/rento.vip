import api from './axios'
import type { PaymentStatus } from './types'

export async function createCheckoutSession(bookingId: string): Promise<{ checkout_url: string }> {
  const res = await api.post<{ checkout_url: string }>('/payments/checkout', {
    booking_id: bookingId,
  })
  return res.data
}

export async function getPaymentStatus(bookingId: string): Promise<{ payment_status: PaymentStatus }> {
  const res = await api.get<{ payment_status: PaymentStatus }>(`/payments/${bookingId}/status`)
  return res.data
}
