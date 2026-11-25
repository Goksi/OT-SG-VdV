import type { ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { ApiError } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { createTestQueryClient } from '@/test/render'
import { actionsApi, useAddSignups } from './api'

function setup() {
  const queryClient = createTestQueryClient()
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return { wrapper, invalidate }
}

describe('useActionMutation', () => {
  afterEach(() => vi.restoreAllMocks())

  it('actionFinishedErrorRefreshesActionQueries', async () => {
    vi.spyOn(actionsApi, 'addSignups').mockRejectedValue(new ApiError(409, 'ACTION_FINISHED', []))
    const { wrapper, invalidate } = setup()
    const { result } = renderHook(() => useAddSignups(10), { wrapper })
    result.current.mutate([1])
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(invalidate.mock.calls.map(([f]) => f?.queryKey)).toContainEqual(queryKeys.actionAll)
  })

  it('otherErrorsDoNotInvalidate', async () => {
    vi.spyOn(actionsApi, 'addSignups').mockRejectedValue(new ApiError(400, 'VALIDATION_FAILED', []))
    const { wrapper, invalidate } = setup()
    const { result } = renderHook(() => useAddSignups(10), { wrapper })
    result.current.mutate([1])
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(invalidate).not.toHaveBeenCalled()
  })
})
