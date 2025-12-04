import { useQuery } from '@tanstack/react-query'
import { useCurrencyStore } from '../store/currencyStore'
import { getCurrencyRates } from '../api/currency'

export function useCurrency() {
  const { userCurrency, rates, setRates, setUserCurrency, convert } = useCurrencyStore()

  useQuery({
    queryKey: ['currencies'],
    queryFn: async () => {
      const data = await getCurrencyRates()
      setRates(data.rates)
      return data
    },
    staleTime: 60 * 60 * 1000, // 1 час
    gcTime: 2 * 60 * 60 * 1000,
    refetchOnWindowFocus: false,
  })

  const formatPrice = (amount: number, fromCurrency = 'USD') => {
    const converted = convert(amount, fromCurrency)
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: userCurrency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(converted)
  }

  return {
    userCurrency,
    rates,
    convert,
    formatPrice,
    setCurrency: setUserCurrency,
  }
}
