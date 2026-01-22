import api from './axios'
import type { HostPublicProfile } from './types'

export const getHostProfile = (hostId: string): Promise<HostPublicProfile> =>
  api.get(`/hosts/${hostId}`).then(r => r.data)
