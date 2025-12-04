import { useEffect, useRef } from 'react'
import { useAuthStore } from '@/store/authStore'
import { refresh } from '@/api/auth'

// useAuth — инициализирует сессию при старте приложения:
// пытается тихо обновить access token через refresh cookie.
// useRef защищает от двойного вызова в React StrictMode —
// без него rotation blacklistит токен при первом вызове,
// второй вызов получает 401 и разлогинивает пользователя.
export function useAuthInit() {
  const { setAuth, clearAuth, setLoading } = useAuthStore()
  const called = useRef(false)

  useEffect(() => {
    if (called.current) return
    called.current = true

    ;(async () => {
      try {
        const data = await refresh()
        setAuth(data.user, data.access_token)
      } catch {
        // Нет активной сессии — не ошибка
        clearAuth()
      }
    })()
  }, [setAuth, clearAuth, setLoading])
}

// useAuth — хук для получения данных авторизации в компонентах.
export function useAuth() {
  const { user, isAuthenticated, isLoading } = useAuthStore()
  return { user, isAuthenticated, isLoading }
}
