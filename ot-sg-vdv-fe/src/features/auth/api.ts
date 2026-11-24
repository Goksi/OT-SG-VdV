import { api } from '@/lib/api'
import type { MeResponse } from '@/types/api'

export const authApi = {
  me: () => api.get<MeResponse>('/api/auth/me'),
  loginWithGoogle: (credential: string) => api.post<MeResponse>('/api/auth/google', { credential }),
  logout: () => api.post<void>('/api/auth/logout'),
}
