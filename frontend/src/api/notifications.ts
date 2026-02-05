// API функции для уведомлений — RentFolio
import api from './axios'
import type { Notification } from './types'

export interface NotificationsResponse {
  data: Notification[]
  unread_count: number
}

export async function listNotifications(): Promise<NotificationsResponse> {
  const res = await api.get<NotificationsResponse>('/notifications')
  return res.data
}

export async function markAllRead(): Promise<void> {
  await api.post('/notifications/read-all')
}

export async function deleteAllNotifications(): Promise<void> {
  await api.delete('/notifications')
}
