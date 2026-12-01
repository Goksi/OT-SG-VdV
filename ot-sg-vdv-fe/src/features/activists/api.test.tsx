import type { ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { queryKeys } from '@/lib/query-keys'
import { createTestQueryClient } from '@/test/render'
import type { ActivistDetail, ActivistRequest } from '@/types/api'
import { activistsApi, useDeleteActivist, useUpdateActivist } from './api'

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
