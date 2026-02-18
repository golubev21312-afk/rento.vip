import api from './axios'

export interface MonthlyRevenue {
  month: string
  revenue: number
  count: number
}

export interface TopProperty {
  id: string
  title: string
  revenue: number
  bookings: number
  rating: number
}

export interface StatusCount {
  status: string
  count: number
}

export interface HostStats {
  monthly_revenue: MonthlyRevenue[]
  status_counts: StatusCount[]
  top_properties: TopProperty[]
  avg_rating: number
  response_rate: number
  occupancy_rate: number
  current_month_revenue: number
  total_bookings: number
  active_properties: number
  generated_at: string
}

export async function getHostStats(): Promise<HostStats> {
  const res = await api.get<HostStats>('/analytics/host')
  return res.data
}
