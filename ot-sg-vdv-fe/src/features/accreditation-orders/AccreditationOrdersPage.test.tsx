import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@/test/render'
import type { DraftEntry, MeResponse } from '@/types/api'
import { accreditationOrdersApi } from './api'
import { AccreditationOrdersPage } from './AccreditationOrdersPage'

const coordinator: MeResponse = { id: 1, email: 'k@example.com', displayName: 'К', role: 'COORDINATOR', status: 'ACTIVE' }

const ana: DraftEntry = { activistId: 1, firstName: 'Ана', lastName: 'Бабић', facultyOrProfession: 'ФОН', type: 'STUDENT' }
const zarko: DraftEntry = { activistId: 2, firstName: 'Жарко', lastName: 'Ћирић', facultyOrProfession: 'Лекар', type: 'CITIZEN' }

describe('AccreditationOrdersPage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('listsDraftRowsInServerOrder', async () => {
    vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([ana, zarko])
    renderWithProviders(<AccreditationOrdersPage />, { me: coordinator })
    const rows = await screen.findAllByRole('listitem')
    expect(rows.map((r) => r.getAttribute('aria-label'))).toEqual(['Ана Бабић', 'Жарко Ћирић'])
    expect(within(rows[0]).getByText('ФОН')).toBeInTheDocument()
    expect(within(rows[0]).getByText('Студент')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Лекар')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Грађанин')).toBeInTheDocument()
  })

  it('flagsRowWithoutFaculty', async () => {
    vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([
      { ...ana, facultyOrProfession: null },
      { ...zarko, facultyOrProfession: '  ' },
    ])
    renderWithProviders(<AccreditationOrdersPage />, { me: coordinator })
    expect(await screen.findAllByText('Без факултета/професије')).toHaveLength(2)
  })

  it('removeButtonCallsApi', async () => {
    vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([ana])
    const remove = vi.spyOn(accreditationOrdersApi, 'remove').mockResolvedValue(undefined as never)
    renderWithProviders(<AccreditationOrdersPage />, { me: coordinator })
    await userEvent.click(await screen.findByRole('button', { name: 'Уклони Ана Бабић' }))
    await vi.waitFor(() => expect(remove).toHaveBeenCalledWith(1))
  })

  it('emptyStateAndDisabledOrder', async () => {
    vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([])
    renderWithProviders(<AccreditationOrdersPage />, { me: coordinator })
    expect(await screen.findByText('Нема активиста за наручивање.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Наручи' })).toBeDisabled()
  })

  it('coordinatorCanOpenPage', async () => {
    vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([ana])
    renderWithProviders(<AccreditationOrdersPage />, { me: coordinator, route: '/akreditacije' })
    expect(await screen.findByRole('heading', { name: 'Наручивање акредитација' })).toBeInTheDocument()
    await screen.findByRole('listitem')
    expect(screen.getByRole('button', { name: 'Наручи' })).toBeEnabled()
  })
})
