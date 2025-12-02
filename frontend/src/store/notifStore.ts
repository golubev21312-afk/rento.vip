// Zustand хранилище уведомлений — RentFolio
import { create } from 'zustand'
import type { Notification } from '@/api/types'

interface NotifState {
  notifications: Notification[]
  unreadCount: number

  setNotifications: (notifs: Notification[], unreadCount: number) => void
  markAllRead: () => void
  clearAll: () => void
  addNotification: (notif: Notification) => void
}

export const useNotifStore = create<NotifState>((set) => ({
  notifications: [],
  unreadCount: 0,

  setNotifications: (notifications, unreadCount) =>
    set({ notifications, unreadCount }),

  markAllRead: () =>
    set((state) => ({
      unreadCount: 0,
      notifications: state.notifications.map((n) => ({
        ...n,
        read_at: n.read_at ?? new Date().toISOString(),
      })),
    })),

  clearAll: () => set({ notifications: [], unreadCount: 0 }),

  addNotification: (notif) =>
    set((state) => ({
      notifications: [notif, ...state.notifications],
      unreadCount: state.unreadCount + 1,
    })),
}))
