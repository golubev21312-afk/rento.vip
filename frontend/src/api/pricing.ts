import api from './axios'
import type { PricingRule, CreatePricingRuleRequest } from './types'

export async function getPricingRules(propertyId: string): Promise<PricingRule[]> {
  const { data } = await api.get<{ data: PricingRule[] }>('/pricing-rules', {
    params: { property_id: propertyId },
  })
  return data.data
}

export async function createPricingRule(input: CreatePricingRuleRequest): Promise<PricingRule> {
  const { data } = await api.post<PricingRule>('/pricing-rules', input)
  return data
}

export async function deletePricingRule(id: string): Promise<void> {
  await api.delete(`/pricing-rules/${id}`)
}
