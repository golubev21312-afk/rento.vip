import api from './axios'
import type { ICalSync, AddICalSyncRequest } from './types'

export async function getICalSyncs(propertyId: string): Promise<ICalSync[]> {
  const { data } = await api.get<{ data: ICalSync[] }>(`/properties/${propertyId}/ical-sync`)
  return data.data
}

export async function addICalSync(
  propertyId: string,
  input: AddICalSyncRequest
): Promise<ICalSync> {
  const { data } = await api.post<ICalSync>(`/properties/${propertyId}/ical-sync`, input)
  return data
}

export async function deleteICalSync(propertyId: string, syncId: string): Promise<void> {
  await api.delete(`/properties/${propertyId}/ical-sync/${syncId}`)
}

export async function triggerICalSync(propertyId: string, syncId: string): Promise<void> {
  await api.post(`/properties/${propertyId}/ical-sync/${syncId}/run`)
}
