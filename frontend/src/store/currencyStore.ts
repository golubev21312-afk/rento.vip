import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface CurrencyState {
  userCurrency: string
  rates: Record<string, number>
  lastFetched: number | null
  setUserCurrency: (currency: string) => void
  setRates: (rates: Record<string, number>) => void
  convert: (amount: number, from?: string) => number
}

export const useCurrencyStore = create<CurrencyState>()(
  persist(
    (set, get) => ({
      userCurrency: 'USD',
      rates: {},
      lastFetched: null,

      setUserCurrency: (currency: string) => set({ userCurrency: currency }),

      setRates: (rates: Record<string, number>) =>
        set({ rates, lastFetched: Date.now() }),

      convert: (amount: number, from = 'USD') => {
        const { rates, userCurrency } = get()
        if (from === userCurrency) return amount
        if (Object.keys(rates).length === 0) return amount

        // Конвертируем через USD как базовую валюту
        const fromRate = rates[from] ?? 1
        const toRate = rates[userCurrency] ?? 1
        return Math.round(((amount / fromRate) * toRate) * 100) / 100
      },
    }),
    {
      name: 'rentfolio-currency',
      partialize: (state) => ({ userCurrency: state.userCurrency }),
    }
  )
)

export const SUPPORTED_CURRENCIES = [
  { code: 'USD', symbol: '$', name: 'Доллар США' },
  { code: 'EUR', symbol: '€', name: 'Евро' },
  { code: 'RUB', symbol: '₽', name: 'Российский рубль' },
  { code: 'GBP', symbol: '£', name: 'Британский фунт' },
  { code: 'CNY', symbol: '¥', name: 'Китайский юань' },
  { code: 'JPY', symbol: '¥', name: 'Японская йена' },
  { code: 'AED', symbol: 'د.إ', name: 'Дирхам ОАЭ' },
  { code: 'TRY', symbol: '₺', name: 'Турецкая лира' },
  { code: 'THB', symbol: '฿', name: 'Тайский бат' },
]
