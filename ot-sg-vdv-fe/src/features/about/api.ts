import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import type { VersionResponse } from '@/types/api'

export const versionApi = {
  get: () => api.get<VersionResponse>('/api/version'),
}

/** Backend version from GET /api/version; fetched only while `enabled` (the About dialog is open). */
export function useBackendVersion(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.version,
    queryFn: versionApi.get,
    select: (r) => r.version,
    staleTime: Infinity,
    enabled,
  })
}
