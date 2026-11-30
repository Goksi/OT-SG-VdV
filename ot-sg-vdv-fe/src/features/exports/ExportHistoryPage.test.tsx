import type { MockInstance } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { exportsApi } from '@/features/exports/api'
import { ExportHistoryPage } from '@/features/exports/ExportHistoryPage'
import { renderWithProviders } from '@/test/render'
import type { ExportHistoryEntry, MeResponse, PageResponse } from '@/types/api'

const admin: MeResponse = { id: 1, email: 'a@example.com', displayName: 'Админ', role: 'ADMINISTRATOR', status: 'ACTIVE' }

function entry(id: number, patch: Partial<ExportHistoryEntry> = {}): ExportHistoryEntry {
  return { id, userDisplayName: 'Пера', exportedAt: '2026-11-30T13:35:00Z', onlyWithActions: false, succeeded: true, ...patch }
}

function pageOf(items: ExportHistoryEntry[], totalElements = items.length): PageResponse<ExportHistoryEntry> {
  return { items, page: 0, size: 20, totalElements, hasNext: false }
}

function renderPage(route = '/eksporti') {
  return renderWithProviders(<ExportHistoryPage />, { me: admin, route })
}

describe('ExportHistoryPage', () => {
  let list: MockInstance<typeof exportsApi.list>

  beforeEach(() => {
    list = vi.spyOn(exportsApi, 'list').mockResolvedValue(pageOf([entry(1)], 45))
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('listsEntriesWithNameTimeAndBadges', async () => {
    list.mockResolvedValue(
      pageOf([
        entry(2, { userDisplayName: 'Пера', onlyWithActions: true, succeeded: true }),
        entry(1, { userDisplayName: 'Мика', onlyWithActions: false, succeeded: false }),
      ]),
    )
    renderPage()

    const pera = within(await screen.findByRole('listitem', { name: 'Пера' }))
    expect(pera.getByText('30. новембар 2026. 14:35')).toBeInTheDocument()
    expect(pera.getByText('Само са акцијама')).toBeInTheDocument()
    expect(pera.queryByText('Неуспешно')).not.toBeInTheDocument()

    const mika = within(screen.getByRole('listitem', { name: 'Мика' }))
    expect(mika.getByText('Сви активисти')).toBeInTheDocument()
    expect(mika.getByText('Неуспешно')).toBeInTheDocument()
  })

  it('showsDeletedUserLabel', async () => {
    list.mockResolvedValue(pageOf([entry(1, { userDisplayName: null })]))
    renderPage()
    expect(await screen.findByRole('listitem', { name: 'Обрисан корисник' })).toBeInTheDocument()
  })

  it('requestsFirstPageOf20ByDefault', async () => {
    renderPage('/eksporti')
    await screen.findByRole('listitem')
    expect(list).toHaveBeenCalledWith(0, 20)
  })

  it('readsPageAndSizeFromUrl', async () => {
    list.mockResolvedValue(pageOf([entry(1)], 450))
    renderPage('/eksporti?page=3&size=50')
    expect(await screen.findByText('Страна 3 од 9')).toBeInTheDocument()
    expect(list).toHaveBeenCalledWith(2, 50)
  })

  it('fallsBackOnInvalidUrlValues', async () => {
    renderPage('/eksporti?page=abc&size=7')
    await screen.findByRole('listitem')
    expect(list).toHaveBeenCalledWith(0, 20)
    expect(list).toHaveBeenCalledTimes(1)
  })

  it('fallsBackOnPageZero', async () => {
    renderPage('/eksporti?page=0')
    await screen.findByRole('listitem')
    expect(list).toHaveBeenCalledWith(0, 20)
    expect(list).toHaveBeenCalledTimes(1)
  })

  it('fallsBackOnHugePage', async () => {
    renderPage('/eksporti?page=1000001')
    await screen.findByRole('listitem')
    expect(list).toHaveBeenCalledWith(0, 20)
    expect(list).toHaveBeenCalledTimes(1)
  })

  it('acceptsPageAtTheUpperBound', async () => {
    renderPage('/eksporti?page=1000000')
    await vi.waitFor(() => expect(list).toHaveBeenCalledWith(999999, 20))
  })

  it('nextAndPreviousMovePages', async () => {
    renderPage()
    expect(await screen.findByText('Страна 1 од 3')).toBeInTheDocument()
    const nav = within(screen.getByRole('navigation', { name: 'Странице' }))
    expect(nav.getByRole('button', { name: /Претходна/ })).toBeDisabled()

    await userEvent.click(nav.getByRole('button', { name: /Следећа/ }))
    expect(await screen.findByText('Страна 2 од 3')).toBeInTheDocument()
    expect(list).toHaveBeenCalledWith(1, 20)

    await userEvent.click(nav.getByRole('button', { name: /Следећа/ }))
    expect(await screen.findByText('Страна 3 од 3')).toBeInTheDocument()
    expect(nav.getByRole('button', { name: /Следећа/ })).toBeDisabled()

    await userEvent.click(nav.getByRole('button', { name: /Претходна/ }))
    expect(await screen.findByText('Страна 2 од 3')).toBeInTheDocument()
  })

  it('changingSizeGoesBackToFirstPage', async () => {
    const { router } = renderPage('/eksporti?page=2')
    await screen.findByText('Страна 2 од 3')

    await userEvent.click(screen.getByRole('combobox', { name: 'По страни' }))
    await userEvent.click(await screen.findByRole('option', { name: '50' }))

    await vi.waitFor(() => expect(list).toHaveBeenCalledWith(0, 50))
    expect(router.state.location.search).toBe('?size=50')
  })

  it('pagePastTheEndJumpsToLastPage', async () => {
    list.mockImplementation(async (page) => (page === 8 ? pageOf([], 45) : pageOf([entry(1)], 45)))
    const { router } = renderPage('/eksporti?page=9')

    await vi.waitFor(() => expect(list).toHaveBeenCalledWith(2, 20))
    expect(await screen.findByText('Страна 3 од 3')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?page=3')
  })

  it('pagePastTheEndNeverShowsEmptyText', async () => {
    list.mockImplementation(async (page) => (page === 8 ? pageOf([], 45) : pageOf([entry(1)], 45)))
    const seen: string[] = []
    const observer = new MutationObserver(() => {
      if (screen.queryByText('Још нема експорта.')) seen.push('empty')
      if (screen.queryByText('Страна 9 од 3')) seen.push('pager')
    })
    observer.observe(document.body, { childList: true, subtree: true, characterData: true })
    renderPage('/eksporti?page=9')

    expect(await screen.findByText('Страна 3 од 3')).toBeInTheDocument()
    observer.disconnect()
    expect(seen).toEqual([])
    expect(screen.queryByText('Још нема експорта.')).not.toBeInTheDocument()
  })

  it('showsEmptyStateWithoutPager', async () => {
    list.mockResolvedValue(pageOf([], 0))
    renderPage()
    expect(await screen.findByText('Још нема експорта.')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Странице' })).not.toBeInTheDocument()
  })
})
