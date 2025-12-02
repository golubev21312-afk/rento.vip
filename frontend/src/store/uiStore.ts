import { create } from 'zustand'

interface UIState {
  darkMode: boolean
  locale: 'ru' | 'en' | 'de'
  sidebarOpen: boolean

  toggleDarkMode: () => void
  setDarkMode: (value: boolean) => void
  setLocale: (locale: 'ru' | 'en' | 'de') => void
  setSidebarOpen: (open: boolean) => void
}

// Читаем сохранённые настройки из localStorage при инициализации
const savedDark = localStorage.getItem('darkMode') === 'true'
const savedLocale = (localStorage.getItem('locale') ?? 'ru') as 'ru' | 'en' | 'de'

// Применяем тему сразу (до React рендера)
if (savedDark) {
  document.documentElement.setAttribute('data-theme', 'dark')
}

export const useUIStore = create<UIState>((set) => ({
  darkMode: savedDark,
  locale: savedLocale,
  sidebarOpen: false,

  toggleDarkMode: () =>
    set((state) => {
      const next = !state.darkMode
      localStorage.setItem('darkMode', String(next))
      document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light')
      return { darkMode: next }
    }),

  setDarkMode: (value) => {
    localStorage.setItem('darkMode', String(value))
    document.documentElement.setAttribute('data-theme', value ? 'dark' : 'light')
    set({ darkMode: value })
  },

  setLocale: (locale) => {
    localStorage.setItem('locale', locale)
    set({ locale })
  },

  setSidebarOpen: (open) => set({ sidebarOpen: open }),
}))
