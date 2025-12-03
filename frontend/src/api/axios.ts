// Axios instance с interceptors — RentFolio
// 401 → silent refresh → retry оригинального запроса

import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios'

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api'

const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  withCredentials: true, // для refresh cookie (httpOnly SameSite=Strict)
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
})

// ── Request interceptor: Bearer токен + автоопределение multipart ─────
api.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`
  }
  // Для FormData убираем Content-Type — браузер сам выставит с boundary
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type']
  }
  return config
})

// ── Response interceptor: 401 → refresh → retry ───────────────────────
let isRefreshing = false
let refreshQueue: ((token: string) => void)[] = []

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean }

    // Пропускаем interceptor для /auth/refresh — useAuthInit сам обрабатывает ошибку
    const isRefreshRequest = String(originalRequest.url ?? '').includes('/auth/refresh')

    if (error.response?.status === 401 && !originalRequest._retry && !isRefreshRequest) {
      // Если токена нет — пользователь не авторизован, просто отклоняем без редиректа
      if (!getAccessToken()) {
        return Promise.reject(error)
      }

      originalRequest._retry = true

      if (isRefreshing) {
        // Ждём пока другой запрос выполнит refresh
        return new Promise((resolve) => {
          refreshQueue.push((token: string) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`
            }
            resolve(api(originalRequest))
          })
        })
      }

      isRefreshing = true
      try {
        const { data } = await axios.post<{ access_token: string }>(
          `${BASE_URL}/auth/refresh`,
          {},
          { withCredentials: true }
        )
        const newToken = data.access_token
        setAccessToken(newToken)

        // Выполняем всех из очереди
        refreshQueue.forEach((cb) => cb(newToken))
        refreshQueue = []

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`
        }
        return api(originalRequest)
      } catch {
        // Refresh провалился — разлогиниваем
        clearAccessToken()
        window.location.href = '/login'
        return Promise.reject(error)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(error)
  }
)

// ── Token storage (in-memory, не localStorage для безопасности) ────────
let _accessToken: string | null = null

export function getAccessToken(): string | null {
  return _accessToken
}

export function setAccessToken(token: string): void {
  _accessToken = token
}

export function clearAccessToken(): void {
  _accessToken = null
}

export default api
