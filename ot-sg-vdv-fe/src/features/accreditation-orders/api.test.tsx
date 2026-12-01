import type { ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import { api } from '@/lib/api'
import { createTestQueryClient } from '@/test/render'
import { accreditationOrdersApi, useOrderAccreditations } from './api'

describe('accreditationOrdersApi', () => {
  afterEach(() => vi.restoreAllMocks())

  it('order_postsIds', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue([])
    await accreditationOrdersApi.order([1, 2])
    expect(post).toHaveBeenCalledWith('/api/accreditation-orders', { activistIds: [1, 2] })
  })

  it('add_postsToDraft', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue([])
    await accreditationOrdersApi.add([3])
    expect(post).toHaveBeenCalledWith('/api/accreditation-orders/draft', { activistIds: [3] })
  })

  it('remove_deletesEntry', async () => {
    const del = vi.spyOn(api, 'del').mockResolvedValue(undefined)
    await accreditationOrdersApi.remove(3)
    expect(del).toHaveBeenCalledWith('/api/accreditation-orders/draft/3')
  })

  it('draft_getsDraft', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue([])
    await accreditationOrdersApi.draft()
    expect(get).toHaveBeenCalledWith('/api/accreditation-orders/draft')
  })

  it('orderInvalidatesActivistAndActionCaches', async () => {
    vi.spyOn(accreditationOrdersApi, 'order').mockResolvedValue([])
    const queryClient = createTestQueryClient()
    queryClient.setQueryData(['activists', {}], [])
    queryClient.setQueryData(['activist', 1], {})
    queryClient.setQueryData(['action', 5], {})
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useOrderAccreditations(), { wrapper })
    await result.current.mutateAsync([1])
    for (const key of [['activists', {}], ['activist', 1], ['action', 5]]) {
      expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true)
    }
  })
})
