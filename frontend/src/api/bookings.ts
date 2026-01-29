// API функции для бронирований — RentFolio
import api from './axios'
import type {
  Booking,
  CreateBookingRequest,
  PromoValidation,
  PriceCalculation,
} from './types'

export interface BookingsListResponse {
  data: Booking[]
  cursor?: string
  has_more: boolean
}

export interface UpdateStatusRequest {
  action: 'confirm' | 'reject' | 'cancel' | 'complete'
  reason?: string
}

export async function createBooking(data: CreateBookingRequest): Promise<Booking> {
  const res = await api.post<Booking>('/bookings', data)
  return res.data
}

export async function getBooking(id: string): Promise<Booking> {
  const res = await api.get<Booking>(`/bookings/${id}`)
  return res.data
}

export async function listMyBookings(params?: {
  cursor?: string
  limit?: number
  view?: 'guest' | 'host'
}): Promise<BookingsListResponse> {
  const res = await api.get<BookingsListResponse>('/me/bookings', { params })
  return res.data
}

export async function listArchivedBookings(params?: {
  view?: 'guest' | 'host'
}): Promise<BookingsListResponse> {
  const res = await api.get<BookingsListResponse>('/me/bookings/archived', { params })
  return res.data
}

export async function archiveBooking(id: string): Promise<void> {
  await api.patch(`/bookings/${id}/archive`)
}

export async function updateBookingStatus(
  id: string,
  req: UpdateStatusRequest
): Promise<Booking> {
  const res = await api.patch<Booking>(`/bookings/${id}/status`, req)
  return res.data
}

export interface PromoValidateRequest {
  code: string
  property_id: string
  check_in: string
  check_out: string
  base_total: number
}

export async function validatePromo(data: PromoValidateRequest): Promise<PromoValidation> {
  const res = await api.post<PromoValidation>('/promo/validate', data)
  return res.data
}

export async function downloadVoucher(id: string, lang = 'ru'): Promise<void> {
  const res = await api.get<string>(`/bookings/${id}/voucher.pdf`, {
    params: { lang },
    responseType: 'text',
  })
  const blob = new Blob([res.data], { type: 'text/html; charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const win = window.open(url, '_blank')
  // после открытия вкладки — освобождаем URL
  if (win) {
    win.addEventListener('load', () => URL.revokeObjectURL(url), { once: true })
  } else {
    setTimeout(() => URL.revokeObjectURL(url), 10000)
  }
}

export function getVoucherUrl(id: string): string {
  return `/api/bookings/${id}/voucher.pdf`
}

export interface PriceRequest {
  check_in: string
  check_out: string
}

export async function calcPrice(
  propertyId: string,
  req: PriceRequest
): Promise<PriceCalculation> {
  const res = await api.get<PriceCalculation>(`/properties/${propertyId}/price`, {
    params: req,
  })
  return res.data
}
