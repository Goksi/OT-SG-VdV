import { act, fireEvent, screen } from '@testing-library/react'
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
    accreditationMade: false,
    accreditationGiven: false,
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

  it('chipTogglesFilter', async () => {
    const list = vi.spyOn(activistsApi, 'list').mockResolvedValue(page([]))
    renderWithProviders(<ActivistsPage />, { me, route: '/aktivisti' })

    const student = await screen.findByRole('button', { name: 'Студент' })
    await userEvent.click(student)
    expect(screen.getByRole('button', { name: 'Студент' })).toHaveAttribute('aria-pressed', 'true')
    await vi.waitFor(() => expect(list).toHaveBeenLastCalledWith({ type: 'STUDENT' }, 0))

    await userEvent.click(screen.getByRole('button', { name: 'Грађанин' }))
    expect(screen.getByRole('button', { name: 'Студент' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Грађанин' })).toHaveAttribute('aria-pressed', 'true')
    await vi.waitFor(() => expect(list).toHaveBeenLastCalledWith({ type: 'CITIZEN' }, 0))

    // Tapping the active chip clears it (the unfiltered list is served from cache in tests).
    await userEvent.click(screen.getByRole('button', { name: 'Грађанин' }))
    expect(screen.getByRole('button', { name: 'Грађанин' })).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(screen.getByRole('button', { name: 'Прошао обуку' }))
    await vi.waitFor(() => expect(list).toHaveBeenLastCalledWith({ trainingCompleted: true }, 0))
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
})
