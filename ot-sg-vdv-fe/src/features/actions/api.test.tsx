import type { ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { ApiError } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { createTestQueryClient } from '@/test/render'
import type { ActionDetail } from '@/types/api'
import { actionsApi, useAddSignups, useAssign, usePatchTeam } from './api'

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

  it('olderResponseArrivingLaterDoesNotOverwriteNewerState', async () => {
    const detail = (marker: string) => ({ id: 7, name: marker }) as unknown as ActionDetail
    let resolveFirst!: (d: ActionDetail) => void
    vi.spyOn(actionsApi, 'assign').mockReturnValue(new Promise((r) => (resolveFirst = r)))
    vi.spyOn(actionsApi, 'patchTeam').mockResolvedValue(detail('second'))
    const queryClient = createTestQueryClient()
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => ({ assign: useAssign(10), patch: usePatchTeam() }), { wrapper })

    result.current.assign.mutate({ activistId: 1, teamId: 2 })
    result.current.patch.mutate({ teamId: 2, patch: { materialGiven: true } })
    await waitFor(() => expect(queryClient.getQueryData(queryKeys.action(7))).toEqual(detail('second')))
    resolveFirst(detail('first'))
    await waitFor(() => expect(result.current.assign.isSuccess).toBe(true))

    expect(queryClient.getQueryData(queryKeys.action(7))).toEqual(detail('second'))
  })
})
