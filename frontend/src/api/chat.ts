// API функции для чата — RentFolio
import api from './axios'
import type { Conversation, Message } from './types'

export interface ConversationsResponse {
  data: Conversation[]
}

export interface MessagesResponse {
  data: Message[]
  cursor: string
  has_more: boolean
}

export interface StartConversationRequest {
  host_id: string
  guest_id?: string
  property_id?: string
  booking_id?: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeConv(c: any): Conversation {
  // backend может вернуть плоские поля other_user_id/other_name или вложенный other_user
  if (!c.other_user && (c.other_user_id || c.other_name)) {
    c.other_user = {
      id: c.other_user_id ?? '',
      name: c.other_name ?? '',
      avatar_url: c.other_avatar ?? undefined,
    }
  }
  if (!c.property_title && c.property?.title) {
    c.property_title = c.property.title
  }
  return c as Conversation
}

export async function listConversations(): Promise<ConversationsResponse> {
  const res = await api.get<ConversationsResponse>('/conversations')
  res.data.data = (res.data.data ?? []).map(normalizeConv)
  return res.data
}

export async function startConversation(
  data: StartConversationRequest
): Promise<Conversation> {
  const res = await api.post<Conversation>('/conversations', data)
  return res.data
}

export async function listMessages(
  convId: string,
  cursor?: string
): Promise<MessagesResponse> {
  const res = await api.get<MessagesResponse>(`/conversations/${convId}/messages`, {
    params: cursor ? { cursor } : undefined,
  })
  return res.data
}

export async function markRead(convId: string): Promise<void> {
  await api.post(`/conversations/${convId}/read`)
}

export async function sendMessageHTTP(convId: string, body: string): Promise<Message> {
  const res = await api.post<Message>(`/conversations/${convId}/messages`, { body })
  return res.data
}

export async function deleteConversation(convId: string): Promise<void> {
  await api.delete(`/conversations/${convId}`)
}
