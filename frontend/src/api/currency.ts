import api from './axios'
import type { CurrencyRatesResponse } from './types'

export async function getCurrencyRates(): Promise<CurrencyRatesResponse> {
  const { data } = await api.get<CurrencyRatesResponse>('/currencies')
  return data
}
