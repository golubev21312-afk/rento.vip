// API функции для /api/me — RentFolio

import api from '@/api/axios'
import type { User } from '@/api/types'

// GET /api/me
export async function getMe(): Promise<User> {
  const res = await api.get<User>('/me')
  return res.data
}

export interface UpdateMeRequest {
  name?: string
  phone?: string | null
  locale?: string
  timezone?: string
}

// PATCH /api/me
export async function updateMe(data: UpdateMeRequest): Promise<User> {
  const res = await api.patch<User>('/me', data)
  return res.data
}

// POST /api/me/avatar   (multipart/form-data)
export async function uploadAvatar(file: File): Promise<{ avatar_url: string }> {
  const form = new FormData()
  form.append('avatar', file)
  // Content-Type не устанавливаем вручную — браузер сам добавит boundary для FormData
  const res = await api.post<{ avatar_url: string }>('/me/avatar', form)
  return res.data
}

// GET /api/me/settings
export async function getSettings(): Promise<{
  locale: string
  timezone: string
  push_subscription: string | null
}> {
  const res = await api.get('/me/settings')
  return res.data
}

// PATCH /api/me/settings
export async function updateSettings(data: { locale?: string; timezone?: string }) {
  const res = await api.patch('/me/settings', data)
  return res.data
}

// POST /api/push/subscribe
export async function subscribePush(subscription: string): Promise<{ message: string }> {
  const res = await api.post<{ message: string }>('/push/subscribe', { subscription })
  return res.data
}

// POST /api/me/verification  (загрузка документов верификации гостя)
export async function uploadVerificationDocs(idDocument: File, selfie: File): Promise<{ status: string }> {
  const form = new FormData()
  form.append('id_document', idDocument)
  form.append('selfie', selfie)
  const res = await api.post<{ status: string }>('/me/verification', form)
  return res.data
}
