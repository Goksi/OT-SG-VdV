import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, saveBlob } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import type {
  Accreditation,
  ActivistDetail,
  ActivistRequest,
  ActivistSummary,
  ActivistType,
  Gender,
  PageResponse,
} from '@/types/api'

export const PAGE_SIZE = 50

/** Query parameters of `GET /api/activists` (contract §C4.2); unset fields are not sent. */
export type ActivistFilter = {
  q?: string
  type?: ActivistType
  gender?: Gender
  trainingCompleted?: boolean
  accreditation?: Accreditation
  whatsappJoined?: boolean
}

export const activistsApi = {
  list: (filter: ActivistFilter, page: number) =>
    api.get<PageResponse<ActivistSummary>>('/api/activists', { ...filter, page, size: PAGE_SIZE }),
  get: (id: number) => api.get<ActivistDetail>(`/api/activists/${id}`),
  create: (body: ActivistRequest) => api.post<ActivistDetail>('/api/activists', body),
  update: (id: number, body: ActivistRequest) => api.put<ActivistDetail>(`/api/activists/${id}`, body),
  remove: (id: number) => api.del(`/api/activists/${id}`),
  /** Downloads the activists xlsx; rejects with `ApiError` on failure. */
  export: async (onlyWithActions: boolean) => {
    const { blob, fileName } = await api.download('/api/activists/export', { onlyWithActions })
    saveBlob(blob, fileName ?? 'stari-grad-aktivisti-eksport.xlsx')
  },
}

/** Server-paged activist list (D24): 50 per page, the next page while `hasNext`. */
export function useActivists(filter: ActivistFilter) {
  return useInfiniteQuery({
    queryKey: queryKeys.activists(filter),
    queryFn: ({ pageParam }) => activistsApi.list(filter, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
    // Keep showing the previous results while a new search or filter loads, instead of a skeleton flash.
    placeholderData: keepPreviousData,
  })
}

/** One activist; ids that are not positive integers (e.g. `/aktivisti/abc`) are never requested. */
export function useActivist(id: number) {
  return useQuery({
    queryKey: queryKeys.activist(id),
    queryFn: () => activistsApi.get(id),
    enabled: isValidId(id),
  })
}

export function isValidId(id: number): boolean {
  return Number.isSafeInteger(id) && id > 0
}

/** Stores the saved activist and refreshes every list. */
function useOnSaved() {
  const queryClient = useQueryClient()
  return (saved: ActivistDetail) => {
    queryClient.setQueryData(queryKeys.activist(saved.id), saved)
    void queryClient.invalidateQueries({ queryKey: queryKeys.activistsAll })
    // Name edits show in the sign-up lists of actions.
    void queryClient.invalidateQueries({ queryKey: queryKeys.actionAll })
  }
}

export function useCreateActivist() {
  const onSaved = useOnSaved()
  return useMutation({ mutationFn: (body: ActivistRequest) => activistsApi.create(body), onSuccess: onSaved })
}

export function useUpdateActivist() {
  const queryClient = useQueryClient()
  const onSaved = useOnSaved()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: ActivistRequest }) => activistsApi.update(id, body),
    onSuccess: (saved) => {
      onSaved(saved)
      // Moving off NOT_ORDERED drops the activist from the accreditation draft; name edits show in it.
      void queryClient.invalidateQueries({ queryKey: queryKeys.accreditationDraft })
    },
  })
}

/** The full-replace PUT body for an activist, with the accreditation overridden. */
export function toActivistRequest(detail: ActivistDetail, accreditation: Accreditation): ActivistRequest {
  return {
    firstName: detail.firstName,
    lastName: detail.lastName,
    email: detail.email,
    phone: detail.phone,
    trainingCompleted: detail.trainingCompleted,
    accreditation,
    whatsappJoined: detail.whatsappJoined,
    type: detail.type,
    facultyOrProfession: detail.facultyOrProfession,
    gender: detail.gender,
  }
}

/** The activist's accreditation was no longer MADE when it was re-read, so nothing was changed. */
export class AccreditationChangedError extends Error {}

/** Marks a MADE accreditation as GIVEN: reads the activist fresh, then PUTs it back with only that field changed. */
export function useMarkAccreditationGiven() {
  const queryClient = useQueryClient()
  const onSaved = useOnSaved()
  return useMutation({
    mutationFn: async (id: number) => {
      const detail = await activistsApi.get(id)
      if (detail.accreditation !== 'MADE') throw new AccreditationChangedError()
      return activistsApi.update(id, toActivistRequest(detail, 'GIVEN'))
    },
    onSuccess: (saved) => {
      onSaved(saved)
      void queryClient.invalidateQueries({ queryKey: queryKeys.accreditationDraft })
    },
    onError: (error) => {
      // The board was stale: refresh it so it shows the real state.
      if (error instanceof AccreditationChangedError) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.actionAll })
      }
    },
  })
}

export function useDeleteActivist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => activistsApi.remove(id),
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.activist(id) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.activistsAll })
      // The backend drops a deleted activist from active shifts.
      void queryClient.invalidateQueries({ queryKey: queryKeys.actionAll })
      void queryClient.invalidateQueries({ queryKey: queryKeys.actionsAll })
      // The backend drops a deleted activist from the accreditation draft.
      void queryClient.invalidateQueries({ queryKey: queryKeys.accreditationDraft })
    },
  })
}
