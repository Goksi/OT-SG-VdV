import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/lib/api'
import { renderWithProviders } from '@/test/render'
import type { ActivistDetail, MeResponse } from '@/types/api'
import { ActivistDetailPage } from './ActivistDetailPage'
import { activistsApi } from './api'

const me: MeResponse = { id: 1, email: 'k@example.com', displayName: 'К', role: 'COORDINATOR', status: 'ACTIVE' }

const jovana: ActivistDetail = {
  id: 7,
  firstName: 'Јована',
  lastName: 'Јовић',
  phone: '+381641234567',
  type: 'CITIZEN',
  gender: 'FEMALE',
  facultyOrProfession: 'Програмер',
  trainingCompleted: true,
  accreditation: 'ORDERED',
  whatsappJoined: true,
  actionCount: 2,
  email: 'jovana@example.com',
  participations: [
    {
      actionId: 11,
      actionName: 'Акција Дорћол',
      actionDate: '2026-11-23',
      shiftCount: 2,
      shifts: [
        { shiftNumber: 1, teamNumber: 2 },
        { shiftNumber: 2, teamNumber: 1 },
      ],
    },
    { actionId: 10, actionName: 'Акција Палилула', actionDate: '2026-10-05', shiftCount: 1, shifts: [{ shiftNumber: 1, teamNumber: 2 }] },
  ],
}

function renderPage(activist: ActivistDetail = jovana) {
  vi.spyOn(activistsApi, 'get').mockResolvedValue(activist)
  return renderWithProviders(<ActivistDetailPage />, { me, route: `/aktivisti/${activist.id}`, path: '/aktivisti/:id' })
}

function value(term: string) {
  const dt = screen.getByText(term, { selector: 'dt' })
  return dt.nextElementSibling?.textContent
}

describe('ActivistDetailPage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('showsFieldsWithTypeLabel', async () => {
    renderPage()
    expect(await screen.findByRole('heading', { name: 'Јована Јовић' })).toBeInTheDocument()
    expect(activistsApi.get).toHaveBeenCalledWith(7)
    expect(value('Занимање')).toBe('Програмер')
    expect(screen.queryByText('Факултет', { selector: 'dt' })).not.toBeInTheDocument()
    expect(value('Тип')).toBe('Грађанин')
    expect(value('Пол')).toBe('Женско')
    expect(value('Телефон')).toBe('064 123 4567')
    expect(value('Имејл')).toBe('jovana@example.com')
    expect(value('Прошао обуку')).toBe('Да')
    expect(value('Акредитација')).toBe('Наручена')
    expect(screen.queryByText('Акредитација направљена', { selector: 'dt' })).not.toBeInTheDocument()
    expect(screen.queryByText('Акредитација дата', { selector: 'dt' })).not.toBeInTheDocument()
    expect(value('Придружен WA заједници')).toBe('Да')
    expect(value('Број акција')).toBe('2')
  })

  it('studentShowsFacultyLabel', async () => {
    renderPage({ ...jovana, type: 'STUDENT', facultyOrProfession: 'ФОН' })
    await screen.findByRole('heading', { name: 'Јована Јовић' })
    expect(value('Факултет')).toBe('ФОН')
  })

  it('showsParticipationHistory', async () => {
    renderPage()
    const history = within(await screen.findByRole('region', { name: 'Учешће на акцијама' }))
    const items = history.getAllByRole('listitem')
    expect(items).toHaveLength(2)

    const first = within(items[0])
    expect(first.getByRole('link', { name: 'Акција Дорћол' })).toHaveAttribute('href', '/akcije/11')
    expect(first.getByText('23. новембар 2026.')).toBeInTheDocument()
    expect(first.getByText('Смена 1 · Тим 2')).toBeInTheDocument()
    expect(first.getByText('Смена 2 · Тим 1')).toBeInTheDocument()

    const second = within(items[1])
    expect(second.getByText('Тим 2')).toBeInTheDocument()
    expect(second.queryByText(/Смена/)).not.toBeInTheDocument()
  })

  it('emptyHistoryMessage', async () => {
    renderPage({ ...jovana, participations: [] })
    expect(await screen.findByText('Још није учествовао ни на једној акцији.')).toBeInTheDocument()
  })

  it('deleteConfirmsThenNavigates', async () => {
    const remove = vi.spyOn(activistsApi, 'remove').mockResolvedValue(undefined)
    const { router } = renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Обриши' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Обрисати активисту?')).toBeInTheDocument()
    expect(remove).not.toHaveBeenCalled()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Обриши' }))
    expect(remove).toHaveBeenCalledWith(7)
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/aktivisti'))
    // Review finding: dropping the cached activist while the page was mounted refetched it (a 404) before leaving.
    expect(activistsApi.get).toHaveBeenCalledTimes(1)
  })

  it('editOpensPrefilledForm', async () => {
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Измени' }))
    expect(await screen.findByText('Измена активисте')).toBeInTheDocument()
    expect(screen.getByLabelText('Презиме')).toHaveValue('Јовић')
  })

  it('notFoundShowsMessage', async () => {
    vi.spyOn(activistsApi, 'get').mockRejectedValue(new ApiError(404, 'NOT_FOUND', []))
    renderWithProviders(<ActivistDetailPage />, { me, route: '/aktivisti/99', path: '/aktivisti/:id' })
    expect(await screen.findByText('Тражени податак не постоји или је обрисан.')).toBeInTheDocument()
  })

  it('linksAreFullTapTargets', async () => {
    renderPage()
    expect(await screen.findByRole('link', { name: '064 123 4567' })).toHaveClass('min-h-11')
    expect(screen.getByRole('link', { name: 'Акција Дорћол' })).toHaveClass('min-h-11')
  })

  it('nonNumericIdShowsNotFoundWithoutRequest', async () => {
    const get = vi.spyOn(activistsApi, 'get')
    renderWithProviders(<ActivistDetailPage />, { me, route: '/aktivisti/abc', path: '/aktivisti/:id' })
    expect(await screen.findByText('Тражени податак не постоји или је обрисан.')).toBeInTheDocument()
    expect(get).not.toHaveBeenCalled()
  })
})
