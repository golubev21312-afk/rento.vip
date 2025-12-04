// API функции аутентификации — RentFolio

import api from '@/api/axios'
import type { User, AuthResponse } from '@/api/types'

export interface RegisterRequest {
  email: string
  password: string
  name: string
  role: 'guest' | 'host'
}

export interface LoginRequest {
  email: string
  password: string
}

// POST /api/auth/register
export async function register(data: RegisterRequest): Promise<{ user: User; message: string }> {
  const res = await api.post<{ user: User; message: string }>('/auth/register', data)
  return res.data
}

// POST /api/auth/login
export async function login(data: LoginRequest): Promise<AuthResponse> {
  const res = await api.post<AuthResponse>('/auth/login', data)
  return res.data
}

// POST /api/auth/refresh  (cookie отправляется автоматически)
export async function refresh(): Promise<AuthResponse> {
  const res = await api.post<AuthResponse>('/auth/refresh')
  return res.data
}

// POST /api/auth/logout
export async function logout(): Promise<void> {
  await api.post('/auth/logout')
}

// GET /api/auth/verify/:token
export async function verifyEmail(token: string): Promise<{ message: string }> {
  const res = await api.get<{ message: string }>(`/auth/verify/${token}`)
  return res.data
}

// POST /api/auth/forgot-password
export async function forgotPassword(email: string): Promise<{ message: string }> {
  const res = await api.post<{ message: string }>('/auth/forgot-password', { email })
  return res.data
}

// POST /api/auth/reset-password
export async function resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
  const res = await api.post<{ message: string }>('/auth/reset-password', {
    token,
    new_password: newPassword,
  })
  return res.data
}
