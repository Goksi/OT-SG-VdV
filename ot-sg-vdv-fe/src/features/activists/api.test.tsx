import type { ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { queryKeys } from '@/lib/query-keys'
import { createTestQueryClient } from '@/test/render'
import type { ActivistDetail, ActivistRequest } from '@/types/api'
import {
  AccreditationChangedError,
  activistsApi,
  toActivistRequest,
  useDeleteActivist,
  useMarkAccreditationGiven,
  useUpdateActivist,
} from './api'

const detail: ActivistDetail = {
  id: 7,
  firstName: 'Ана',
  lastName: 'Анић',
  phone: '+381641234567',
  email: null,
  type: 'CITIZEN',
  gender: 'FEMALE',
  facultyOrProfession: null,
  trainingCompleted: true,
  accreditation: 'MADE',
  whatsappJoined: true,
  actionCount: 2,
  participations: [],
}

function setup() {
  const queryClient = createTestQueryClient()
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return { wrapper, invalidate, queryClient }
}

describe('activist mutations', () => {
  afterEach(() => vi.restoreAllMocks())

  it('deleteInvalidatesActionsToo', async () => {
    vi.spyOn(activistsApi, 'remove').mockResolvedValue(undefined)
    const { wrapper, invalidate } = setup()
    const { result } = renderHook(() => useDeleteActivist(), { wrapper })
    result.current.mutate(7)
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const keys = invalidate.mock.calls.map(([f]) => f?.queryKey)
    expect(keys).toContainEqual(queryKeys.activistsAll)
    expect(keys).toContainEqual(queryKeys.actionAll)
    expect(keys).toContainEqual(queryKeys.actionsAll)
  })

  it('updateInvalidatesActionDetails', async () => {
    vi.spyOn(activistsApi, 'update').mockResolvedValue({ id: 7 } as ActivistDetail)
    const { wrapper, invalidate } = setup()
    const { result } = renderHook(() => useUpdateActivist(), { wrapper })
    result.current.mutate({ id: 7, body: {} as ActivistRequest })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(invalidate.mock.calls.map(([f]) => f?.queryKey)).toContainEqual(queryKeys.actionAll)
  })

  it('updateInvalidatesAccreditationDraft', async () => {
    vi.spyOn(activistsApi, 'update').mockResolvedValue({ id: 7 } as ActivistDetail)
    const { wrapper, queryClient } = setup()
    queryClient.setQueryData(queryKeys.accreditationDraft, [])
    const { result } = renderHook(() => useUpdateActivist(), { wrapper })
    result.current.mutate({ id: 7, body: {} as ActivistRequest })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(queryClient.getQueryState(queryKeys.accreditationDraft)?.isInvalidated).toBe(true)
  })

  it('deleteInvalidatesAccreditationDraft', async () => {
    vi.spyOn(activistsApi, 'remove').mockResolvedValue(undefined)
    const { wrapper, queryClient } = setup()
    queryClient.setQueryData(queryKeys.accreditationDraft, [])
    const { result } = renderHook(() => useDeleteActivist(), { wrapper })
    result.current.mutate(7)
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(queryClient.getQueryState(queryKeys.accreditationDraft)?.isInvalidated).toBe(true)
  })
})

describe('markAccreditationGiven', () => {
  afterEach(() => vi.restoreAllMocks())

  it('toActivistRequest_copiesEveryFieldAndOverridesAccreditation', () => {
    expect(toActivistRequest(detail, 'GIVEN')).toEqual({
      firstName: 'Ана',
      lastName: 'Анић',
      phone: '+381641234567',
      email: null,
      type: 'CITIZEN',
      gender: 'FEMALE',
      facultyOrProfession: null,
      trainingCompleted: true,
      accreditation: 'GIVEN',
      whatsappJoined: true,
    })
  })

  it('markGiven_getsThenPutsGiven', async () => {
    vi.spyOn(activistsApi, 'get').mockResolvedValue({ ...detail, accreditation: 'MADE' })
    const update = vi.spyOn(activistsApi, 'update').mockResolvedValue({ ...detail, accreditation: 'GIVEN' })
    const { wrapper } = setup()
    const { result } = renderHook(() => useMarkAccreditationGiven(), { wrapper })
    await result.current.mutateAsync(7)
    expect(update).toHaveBeenCalledExactlyOnceWith(7, toActivistRequest(detail, 'GIVEN'))
  })

  it('markGiven_staleStateDoesNotPut', async () => {
    vi.spyOn(activistsApi, 'get').mockResolvedValue({ ...detail, accreditation: 'NOT_ORDERED' })
    const update = vi.spyOn(activistsApi, 'update')
    const { wrapper, queryClient } = setup()
    queryClient.setQueryData(['action', 5], {})
    const { result } = renderHook(() => useMarkAccreditationGiven(), { wrapper })
    await expect(result.current.mutateAsync(7)).rejects.toBeInstanceOf(AccreditationChangedError)
    expect(update).not.toHaveBeenCalled()
    await waitFor(() => expect(queryClient.getQueryState(['action', 5])?.isInvalidated).toBe(true))
  })

  it('markGiven_successInvalidatesActionAndDraft', async () => {
    vi.spyOn(activistsApi, 'get').mockResolvedValue(detail)
    vi.spyOn(activistsApi, 'update').mockResolvedValue({ ...detail, accreditation: 'GIVEN' })
    const { wrapper, queryClient } = setup()
    queryClient.setQueryData(['action', 5], {})
    queryClient.setQueryData(queryKeys.accreditationDraft, [])
    const { result } = renderHook(() => useMarkAccreditationGiven(), { wrapper })
    await result.current.mutateAsync(7)
    await waitFor(() => {
      expect(queryClient.getQueryState(['action', 5])?.isInvalidated).toBe(true)
      expect(queryClient.getQueryState(queryKeys.accreditationDraft)?.isInvalidated).toBe(true)
    })
  })
})
