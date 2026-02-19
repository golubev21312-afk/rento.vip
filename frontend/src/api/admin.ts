import api from './axios'

export interface AdminUser {
  id: string
  email: string
  role: string
  name: string
  verified: boolean
  guest_verification_status: string
  created_at: string
  is_blocked: boolean
}

export interface SupportChat {
  id: string
  created_at: string
  user_id: string
  user_name: string
  user_email: string
  last_msg: string | null
  last_at: string | null
}

export interface AdminProperty {
  id: string
  title: string
  city: string
  status: string
  verification_status: string
  host_id: string
  host_name: string
  created_at: string
}

export interface PendingProperty {
  id: string
  title: string
  host_id: string
  host_name: string
  created_at: string
  document_url: string
}

export interface PendingGuest {
  id: string
  name: string
  email: string
  created_at: string
  id_document_url: string
  selfie_url: string
}

export interface PendingVerifications {
  properties: PendingProperty[]
  guests: PendingGuest[]
}

export async function adminListUsers(): Promise<{ data: AdminUser[] }> {
  const res = await api.get<{ data: AdminUser[] }>('/admin/users')
  return res.data
}

export async function adminUpdateUserStatus(id: string, role: string): Promise<void> {
  await api.patch(`/admin/users/${id}/status`, { role })
}

export async function adminVerifyGuest(id: string, status: 'verified' | 'rejected', reason?: string): Promise<void> {
  await api.patch(`/admin/users/${id}/verify`, { status, reason })
}

export async function adminListProperties(): Promise<{ data: AdminProperty[] }> {
  const res = await api.get<{ data: AdminProperty[] }>('/admin/properties')
  return res.data
}

export async function adminVerifyProperty(id: string, status: 'verified' | 'rejected', reason?: string): Promise<void> {
  await api.patch(`/admin/properties/${id}/verify`, { status, reason })
}

export async function adminGetVerifications(): Promise<PendingVerifications> {
  const res = await api.get<PendingVerifications>('/admin/verifications')
  return res.data
}

export async function adminBlockUser(id: string, blocked: boolean): Promise<void> {
  await api.patch(`/admin/users/${id}/block`, { blocked })
}

export async function adminDeleteUser(id: string): Promise<void> {
  await api.delete(`/admin/users/${id}`)
}

export async function adminListSupportChats(): Promise<{ data: SupportChat[] }> {
  const res = await api.get<{ data: SupportChat[] }>('/admin/support')
  return res.data
}

export async function startSupportChat(): Promise<{ id: string }> {
  const res = await api.post<{ id: string }>('/support/conversation')
  return res.data
}
