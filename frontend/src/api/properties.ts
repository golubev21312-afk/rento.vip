// API функции для объектов недвижимости — RentFolio

import i18n from '@/i18n/i18n'
import api from '@/api/axios'
import type {
  Property,
  PropertyFilters,
  PropertiesListResponse,
  CreatePropertyRequest,
  PropertyPhoto,
  PhotoReorderItem,
  AvailabilityResponse,
  PriceCalculation,
} from '@/api/types'

// GET /api/properties
export async function getProperties(filters: PropertyFilters = {}): Promise<PropertiesListResponse> {
  const params: Record<string, string> = {}
  if (filters.q) params.q = filters.q
  if (filters.city) params.city = filters.city
  if (filters.type) params.type = filters.type
  if (filters.price_min !== undefined) params.price_min = String(filters.price_min)
  if (filters.price_max !== undefined) params.price_max = String(filters.price_max)
  if (filters.capacity !== undefined) params.capacity = String(filters.capacity)
  if (filters.instant_book) params.instant_book = 'true'
  if (filters.verified) params.verified = 'true'
  if (filters.sort) params.sort = filters.sort
  if (filters.cursor) params.cursor = filters.cursor
  if (filters.limit !== undefined) params.limit = String(filters.limit)
  if (filters.bbox) params.bbox = filters.bbox.join(',')
  // Язык интерфейса для наложения переводов title/description
  const lang = i18n.language
  if (lang && lang !== 'ru') params.lang = lang

  const res = await api.get<PropertiesListResponse>('/properties', { params })
  return res.data
}

// GET /api/properties/:slug
export async function getPropertyBySlug(slug: string): Promise<Property> {
  const lang = i18n.language
  const params: Record<string, string> = {}
  if (lang && lang !== 'ru') params.lang = lang
  const res = await api.get<Property>(`/properties/${slug}`, { params })
  return res.data
}

// PATCH /api/properties/:id/translations
export async function setPropertyTranslation(
  id: string,
  lang: string,
  title: string,
  description: string,
): Promise<void> {
  await api.patch(`/properties/${id}/translations`, { lang, title, description })
}

// POST /api/properties (Host only)
export async function createProperty(data: CreatePropertyRequest): Promise<Property> {
  const res = await api.post<Property>('/properties', data)
  return res.data
}

// PATCH /api/properties/:id
export async function patchProperty(id: string, fields: Partial<Property>): Promise<Property> {
  const res = await api.patch<Property>(`/properties/${id}`, fields)
  return res.data
}

// DELETE /api/properties/:id
export async function deleteProperty(id: string): Promise<void> {
  await api.delete(`/properties/${id}`)
}

// GET /api/me/properties
export async function getMyProperties(): Promise<Property[]> {
  const res = await api.get<Property[]>('/me/properties')
  return res.data
}

// POST /api/properties/:id/photos (multipart)
export async function uploadPhotos(propertyId: string, files: File[]): Promise<PropertyPhoto[]> {
  const form = new FormData()
  files.forEach((f) => form.append('photos', f))
  const res = await api.post<PropertyPhoto[]>(`/properties/${propertyId}/photos`, form)
  return res.data
}

// PATCH /api/properties/:id/photos/reorder
export async function reorderPhotos(propertyId: string, items: PhotoReorderItem[]): Promise<void> {
  await api.patch(`/properties/${propertyId}/photos/reorder`, items)
}

// DELETE /api/properties/:id/photos/:photoId
export async function deletePhoto(propertyId: string, photoId: string): Promise<void> {
  await api.delete(`/properties/${propertyId}/photos/${photoId}`)
}

// GET /api/properties/:id/availability
export async function getAvailability(
  propertyId: string,
  from: string,
  to: string,
): Promise<AvailabilityResponse> {
  const res = await api.get<AvailabilityResponse>(`/properties/${propertyId}/availability`, {
    params: { from, to },
  })
  return res.data
}

// GET /api/properties/:id/price
export async function getPrice(
  propertyId: string,
  checkIn: string,
  checkOut: string,
): Promise<PriceCalculation> {
  const res = await api.get<PriceCalculation>(`/properties/${propertyId}/price`, {
    params: { check_in: checkIn, check_out: checkOut },
  })
  return res.data
}

// ── Архивирование объектов (Фаза 06) ─────────────────────────────────────

export async function archiveProperty(id: string): Promise<void> {
  await api.patch(`/properties/${id}/archive`)
}

export async function unarchiveProperty(id: string): Promise<void> {
  await api.patch(`/properties/${id}/unarchive`)
}

export async function listArchivedProperties(): Promise<{ data: Property[] }> {
  const res = await api.get<{ data: Property[] }>('/me/properties/archived')
  return res.data
}

// ── Верификация объекта ───────────────────────────────────────────────────

export async function uploadVerificationDoc(propertyId: string, file: File): Promise<{ verification_status: string }> {
  const form = new FormData()
  form.append('document', file)
  const res = await api.post(`/properties/${propertyId}/verification`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return res.data
}
