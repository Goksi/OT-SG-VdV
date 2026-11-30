import { api } from '@/lib/api'
import { exportsApi } from './api'

describe('exportsApi', () => {
  afterEach(() => vi.restoreAllMocks())

  it('list_passesZeroBasedPageAndSize', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ items: [] })

    await exportsApi.list(2, 50)

    expect(get).toHaveBeenCalledWith('/api/exports', { page: 2, size: 50 })
  })
})
