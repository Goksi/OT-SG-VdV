import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import type { ExportHistoryEntry, PageResponse } from '@/types/api'

export const PAGE_SIZES = [20, 50, 100] as const
export const DEFAULT_PAGE_SIZE = 20

export const exportsApi = {
  /** `page` is zero-based. */
  list: (page: number, size: number) => api.get<PageResponse<ExportHistoryEntry>>('/api/exports', { page, size }),
}

export function useExportHistory(page: number, size: number) {
  return useQuery({
    queryKey: queryKeys.exports(page, size),
    queryFn: () => exportsApi.list(page, size),
    placeholderData: keepPreviousData,
  })
}
