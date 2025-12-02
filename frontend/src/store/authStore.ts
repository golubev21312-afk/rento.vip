import { create } from 'zustand'
import { setAccessToken, clearAccessToken } from '@/api/axios'
import type { User } from '@/api/types'

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean

  // Вызывается после успешного login / refresh
  setAuth: (user: User, accessToken: string) => void

  // Вызывается после logout или 401 без возможности refresh
  clearAuth: () => void

  // Устанавливает только новый access token (после refresh)
  setToken: (token: string) => void

  // Обновляет данные пользователя (после PATCH /api/me)
  updateUser: (partial: Partial<User>) => void

  setLoading: (loading: boolean) => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true, // true на старте — ждём попытку silent refresh

  setAuth: (user, accessToken) => {
    setAccessToken(accessToken)
    set({ user, isAuthenticated: true, isLoading: false })
    // Сливаем анонимный wishlist после авторизации
    import('@/store/wishlistStore').then(({ useWishlistStore }) => {
      useWishlistStore.getState().mergeAnon()
    })
  },

  clearAuth: () => {
    clearAccessToken()
    set({ user: null, isAuthenticated: false, isLoading: false })
    // Сбрасываем кэш запросов при выходе — чтобы данные не смешивались между пользователями
    import('@/api/queryClient').then(({ queryClient }) => {
      queryClient.clear()
    }).catch(() => {/* игнор */})
  },

  setToken: (token) => {
    setAccessToken(token)
  },

  updateUser: (partial) => {
    set((state) => ({
      user: state.user ? { ...state.user, ...partial } : null,
    }))
  },

  setLoading: (loading) => set({ isLoading: loading }),
}))
