import { act, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@/test/render'
import type { ActivistSummary, MeResponse, PageResponse } from '@/types/api'
import { ActivistsPage } from './ActivistsPage'
import { activistsApi } from './api'

const me: MeResponse = { id: 1, email: 'k@example.com', displayName: 'К', role: 'COORDINATOR', status: 'ACTIVE' }

function activist(id: number, firstName: string, lastName: string): ActivistSummary {
  return {
    id,
    firstName,
    lastName,
    phone: '+381641234567',
    type: 'STUDENT',
    gender: 'MALE',
    facultyOrProfession: null,
    trainingCompleted: false,
    accreditation: 'NOT_ORDERED',
    whatsappJoined: false,
    actionCount: 3,
  }
}

function page(items: ActivistSummary[], hasNext = false, index = 0): PageResponse<ActivistSummary> {
  return { items, page: index, size: 50, totalElements: items.length + (hasNext ? 50 : 0), hasNext }
}

describe('ActivistsPage', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('showsCardsWithNationalPhoneAndCount', async () => {
    vi.spyOn(activistsApi, 'list').mockResolvedValue(page([activist(1, 'Марко', 'Марковић')]))
    renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti' })

    const link = await screen.findAllByRole('link', { name: 'Марко Марковић' })
    expect(link[0]).toHaveAttribute('href', '/aktivisti/1')
    expect(screen.getAllByRole('link', { name: '064 123 4567' })[0]).toHaveAttribute('href', 'tel:+381641234567')
    expect(screen.getAllByText('Акција: 3').length).toBeGreaterThan(0)
  })

  it('typingSearchDebouncesAndQueries', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const list = vi.spyOn(activistsApi, 'list').mockResolvedValue(page([]))
    renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti' })
    await vi.waitFor(() => expect(list).toHaveBeenCalledTimes(1))

    fireEvent.change(screen.getByRole('searchbox', { name: 'Претрага активиста' }), { target: { value: 'мар' } })
    await act(() => vi.advanceTimersByTimeAsync(200))
    expect(list).toHaveBeenCalledTimes(1)

    await act(() => vi.advanceTimersByTimeAsync(150))
    await vi.waitFor(() => expect(list).toHaveBeenLastCalledWith({ q: 'мар' }, 0))
  })

  async function openDrawer() {
    await userEvent.click(await screen.findByRole('button', { name: /^Филтери/ }))
    return within(await screen.findByRole('dialog', { name: 'Филтери' }))
  }

  it('drawerAppliesFalseFlagLive', async () => {
    const list = vi.spyOn(activistsApi, 'list').mockResolvedValue(page([]))
    const { router } = renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti' })

    const dialog = await openDrawer()
    const group = dialog.getByRole('radiogroup', { name: 'Прошао обуку' })
    await userEvent.click(within(group).getByRole('radio', { name: 'Не' }))

    await vi.waitFor(() => expect(list).toHaveBeenLastCalledWith({ trainingCompleted: false }, 0))
    expect(screen.getByRole('dialog', { name: 'Филтери' })).toBeInTheDocument()
    expect(router.state.location.search).toContain('trainingCompleted=false')
    // The open modal hides the page behind it from the accessibility tree.
    expect(screen.getByRole('button', { name: 'Филтери · 1', hidden: true })).toBeInTheDocument()
  })

  it('desktopPanelHasControlsAndReset', async () => {
    const list = vi.spyOn(activistsApi, 'list').mockResolvedValue(page([]))
    const { router } = renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti?trainingCompleted=true' })

    const panel = within(await screen.findByRole('complementary', { name: 'Филтери' }))
    const group = panel.getByRole('radiogroup', { name: 'Прошао обуку' })
    expect(within(group).getByRole('radio', { name: 'Да' })).toHaveAttribute('aria-checked', 'true')

    await userEvent.click(within(group).getByRole('radio', { name: 'Не' }))
    await vi.waitFor(() => expect(list).toHaveBeenLastCalledWith({ trainingCompleted: false }, 0))

    await userEvent.click(panel.getByRole('button', { name: 'Поништи' }))
    expect(router.state.location.search).not.toContain('trainingCompleted')
  })

  it('summaryChipRemovesFilter', async () => {
    vi.spyOn(activistsApi, 'list').mockResolvedValue(page([]))
    const { router } = renderWithProviders(<ActivistsPage />, {
      me,
      route: '/aktivisti?type=STUDENT&whatsappJoined=true',
    })

    const first = await screen.findByRole('button', { name: 'Уклони филтер: Студент' })
    expect(screen.getByRole('button', { name: 'Уклони филтер: WA заједница: Да' })).toBeInTheDocument()
    await userEvent.click(first)

    expect(router.state.location.search).not.toContain('type')
    expect(screen.getByRole('button', { name: 'Филтери · 1' })).toBeInTheDocument()
  })

  it('resetKeepsSearch', async () => {
    vi.spyOn(activistsApi, 'list').mockResolvedValue(page([]))
    const { router } = renderWithProviders(<ActivistsPage />, {
      me,
      route: '/aktivisti?q=мар&gender=MALE&accreditation=MADE',
    })

    const dialog = await openDrawer()
    await userEvent.click(dialog.getByRole('button', { name: 'Поништи' }))

    expect(router.state.location.search).toBe('?q=%D0%BC%D0%B0%D1%80')
    expect(screen.getByRole('searchbox', { name: 'Претрага активиста', hidden: true })).toHaveValue('мар')
  })

  it('accreditationFilterSentToApi', async () => {
    const list = vi.spyOn(activistsApi, 'list').mockResolvedValue(page([]))
    renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti?accreditation=ORDERED' })

    await vi.waitFor(() => expect(list).toHaveBeenCalledWith(expect.objectContaining({ accreditation: 'ORDERED' }), 0))
    expect(await screen.findByRole('button', { name: 'Уклони филтер: Акредитација: Наручена' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Филтери · 1' })).toBeInTheDocument()
  })

  it('resetDisabledWithoutFiltersAndRed', async () => {
    vi.spyOn(activistsApi, 'list').mockResolvedValue(page([]))
    const { router } = renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti?q=мар' })

    // The search alone is not a filter: nothing to reset in either copy.
    const panelReset = within(await screen.findByRole('complementary', { name: 'Филтери' })).getByRole('button', {
      name: 'Поништи',
    })
    expect(panelReset).toBeDisabled()
    const dialog = await openDrawer()
    const drawerReset = dialog.getByRole('button', { name: 'Поништи' })
    expect(drawerReset).toBeDisabled()
    for (const button of [panelReset, drawerReset]) expect(button).toHaveClass('bg-white', 'border-destructive', 'text-destructive')

    await userEvent.click(within(dialog.getByRole('radiogroup', { name: 'Пол' })).getByRole('radio', { name: 'Женско' }))
    await vi.waitFor(() => expect(router.state.location.search).toContain('gender=FEMALE'))
    expect(dialog.getByRole('button', { name: 'Поништи' })).toBeEnabled()
    expect(
      within(screen.getByRole('complementary', { name: 'Филтери', hidden: true })).getByRole('button', {
        name: 'Поништи',
        hidden: true,
      }),
    ).toBeEnabled()
  })

  it('showButtonCountsAndCloses', async () => {
    vi.spyOn(activistsApi, 'list').mockResolvedValue({ ...page([activist(1, 'Ана', 'Илић')]), totalElements: 42 })
    renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti' })

    const dialog = await openDrawer()
    await userEvent.click(await dialog.findByRole('button', { name: 'Прикажи 42' }))
    // vaul keeps the content mounted for its exit animation, which jsdom never finishes.
    await vi.waitFor(() =>
      expect(screen.getByRole('dialog', { name: 'Филтери', hidden: true })).toHaveAttribute('data-state', 'closed'),
    )
  })

  it('showButtonHidesStaleCountWhileLoading', async () => {
    vi.spyOn(activistsApi, 'list')
      .mockResolvedValueOnce({ ...page([activist(1, 'Ана', 'Илић')]), totalElements: 42 })
      .mockReturnValue(new Promise(() => {}))
    renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti' })

    const dialog = await openDrawer()
    await dialog.findByRole('button', { name: 'Прикажи 42' })
    const group = dialog.getByRole('radiogroup', { name: 'Прошао обуку' })
    await userEvent.click(within(group).getByRole('radio', { name: 'Не' }))

    expect(await dialog.findByRole('button', { name: 'Прикажи резултате' })).toBeInTheDocument()
    expect(dialog.queryByRole('button', { name: 'Прикажи 42' })).toBeNull()
  })

  it('showButtonBeforeFirstResult', async () => {
    vi.spyOn(activistsApi, 'list').mockReturnValue(new Promise(() => {}))
    renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti' })

    const dialog = await openDrawer()
    expect(dialog.getByRole('button', { name: 'Прикажи резултате' })).toBeInTheDocument()
  })

  it('noSidewaysChipRow', async () => {
    vi.spyOn(activistsApi, 'list').mockResolvedValue(page([]))
    const { container } = renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti?type=STUDENT' })
    await screen.findByText('Нема активиста за изабране филтере.')
    expect(container.querySelector('.overflow-x-auto')).toBeNull()
  })

  it('loadMoreShownWhenHasNext', async () => {
    const list = vi
      .spyOn(activistsApi, 'list')
      .mockResolvedValueOnce(page([activist(1, 'Ана', 'Илић')], true))
      .mockResolvedValueOnce(page([activist(2, 'Бора', 'Јовић')], false, 1))
    renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti' })

    await userEvent.click(await screen.findByRole('button', { name: 'Учитај још' }))
    expect(list).toHaveBeenLastCalledWith({}, 1)
    expect((await screen.findAllByRole('link', { name: 'Бора Јовић' })).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('link', { name: 'Ана Илић' }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: 'Учитај још' })).not.toBeInTheDocument()
  })

  it('emptyStateMessage', async () => {
    vi.spyOn(activistsApi, 'list').mockResolvedValue(page([]))
    renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti' })
    expect(await screen.findByText('Нема активиста за изабране филтере.')).toBeInTheDocument()
  })

  it('fabOpensCreateForm', async () => {
    vi.spyOn(activistsApi, 'list').mockResolvedValue(page([]))
    renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti' })

    await userEvent.click(await screen.findByRole('button', { name: 'Додај активисту' }))
    expect(await screen.findByText('Нови активиста')).toBeInTheDocument()
    expect(screen.getByLabelText('Име')).toHaveValue('')
  })

  it('cardLinksAreFullTapTargets', async () => {
    vi.spyOn(activistsApi, 'list').mockResolvedValue(page([activist(1, 'Марко', 'Марковић')]))
    renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti' })

    for (const link of await screen.findAllByRole('link', { name: 'Марко Марковић' })) expect(link).toHaveClass('min-h-11')
    for (const link of screen.getAllByRole('link', { name: '064 123 4567' })) expect(link).toHaveClass('min-h-11')
  })

  it('keepsPreviousResultsWhileSearching', async () => {
    const list = vi
      .spyOn(activistsApi, 'list')
      .mockResolvedValueOnce(page([activist(1, 'Ана', 'Илић')]))
      .mockReturnValueOnce(new Promise(() => {}))
    renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti' })
    await screen.findAllByRole('link', { name: 'Ана Илић' })

    await userEvent.type(screen.getByRole('searchbox', { name: 'Претрага активиста' }), 'бор')
    await vi.waitFor(() => expect(list).toHaveBeenLastCalledWith({ q: 'бор' }, 0), { timeout: 2000 })
    expect(screen.getAllByRole('link', { name: 'Ана Илић' }).length).toBeGreaterThan(0)
    expect(document.querySelector('[aria-busy="true"]')).toBeNull()
  })

  describe('export button', () => {
    const exportName = 'Експортуј активисте'

    function renderPage() {
      vi.spyOn(activistsApi, 'list').mockResolvedValue(page([]))
      renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti' })
    }

    it('exportButton_sitsInFilterRowOnMobile', async () => {
      renderPage()
      const filter = screen.getByRole('button', { name: 'Филтери' })
      const row = filter.parentElement!
      expect(row).toHaveClass('lg:hidden')
      expect(within(row).getByRole('button', { name: exportName })).toBeInTheDocument()
    })

    it('exportButton_inDesktopFilterCard', async () => {
      renderPage()
      const panel = screen.getByRole('complementary', { name: 'Филтери' })
      expect(within(panel).getByRole('button', { name: exportName })).toBeInTheDocument()
    })

    it('exportButton_opensDialog', async () => {
      renderPage()
      const row = screen.getByRole('button', { name: 'Филтери' }).parentElement!
      await userEvent.click(within(row).getByRole('button', { name: exportName }))
      expect(await screen.findByRole('dialog', { name: 'Експорт активиста' })).toBeInTheDocument()
    })
  })
})
