import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import type { DraftEntry } from '@/types/api'

export const accreditationOrdersApi = {
  draft: () => api.get<DraftEntry[]>('/api/accreditation-orders/draft'),
  add: (ids: number[]) => api.post<DraftEntry[]>('/api/accreditation-orders/draft', { activistIds: ids }),
  remove: (activistId: number) => api.del(`/api/accreditation-orders/draft/${activistId}`),
  order: (ids: number[]) => api.post<DraftEntry[]>('/api/accreditation-orders', { activistIds: ids }),
}

/** Shared draft; default refetch-on-focus stays on so other coordinators' changes show up. */
export function useAccreditationDraft(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.accreditationDraft,
    queryFn: accreditationOrdersApi.draft,
    enabled: options.enabled ?? true,
  })
}

export function useAddToDraft() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (ids: number[]) => accreditationOrdersApi.add(ids),
    onSuccess: (draft) => queryClient.setQueryData(queryKeys.accreditationDraft, draft),
  })
}

export function useRemoveFromDraft() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (activistId: number) => accreditationOrdersApi.remove(activistId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.accreditationDraft }),
  })
}

export function useOrderAccreditations() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (ids: number[]) => accreditationOrdersApi.order(ids),
    onSuccess: (draft) => {
      queryClient.setQueryData(queryKeys.accreditationDraft, draft)
      // Ordered activists change accreditation status: refresh list, detail and the action/team board.
      void queryClient.invalidateQueries({ queryKey: queryKeys.activistsAll })
      void queryClient.invalidateQueries({ queryKey: ['activist'] })
      void queryClient.invalidateQueries({ queryKey: queryKeys.actionAll })
    },
  })
}
