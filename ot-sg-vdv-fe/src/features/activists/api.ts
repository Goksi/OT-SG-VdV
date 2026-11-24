import { useInfiniteQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import type { ActivistSummary, ActivistType, Gender, PageResponse } from '@/types/api'

export const PAGE_SIZE = 50

/** Query parameters of `GET /api/activists` (contract §C4.2); unset fields are not sent. */
export type ActivistFilter = {
  q?: string
  type?: ActivistType
  gender?: Gender
  trainingCompleted?: boolean
  accreditationMade?: boolean
  accreditationGiven?: boolean
  whatsappJoined?: boolean
}

export const activistsApi = {
  list: (filter: ActivistFilter, page: number) =>
    api.get<PageResponse<ActivistSummary>>('/api/activists', { ...filter, page, size: PAGE_SIZE }),
}

/** Server-paged activist list (D24): 50 per page, the next page while `hasNext`. */
export function useActivists(filter: ActivistFilter) {
  return useInfiniteQuery({
    queryKey: queryKeys.activists(filter),
    queryFn: ({ pageParam }) => activistsApi.list(filter, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
  })
}
