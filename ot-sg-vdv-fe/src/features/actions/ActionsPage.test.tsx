import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@/test/render'
import type { ActionSummary, MeResponse } from '@/types/api'
import { ActionsPage } from './ActionsPage'
import { actionsApi } from './api'

const me: MeResponse = { id: 1, email: 'k@example.com', displayName: 'К', role: 'COORDINATOR', status: 'ACTIVE' }

const summary: ActionSummary = {
  id: 5,
  name: 'Акција Дорћол',
  date: '2026-12-05',
  location: 'Дорћол',
  status: 'ACTIVE',
  shiftCount: 2,
  signupCount: 7,
}

describe('ActionsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('cardShowsDateAndCounts', async () => {
    vi.spyOn(actionsApi, 'list').mockResolvedValue([summary])
    renderWithProviders(<ActionsPage />, { me, route: '/akcije' })

    const link = await screen.findByRole('link', { name: 'Акција Дорћол' })
    expect(link).toHaveAttribute('href', '/akcije/5')
    expect(screen.getByText('5. децембар 2026.')).toBeInTheDocument()
    expect(screen.getByText('Дорћол')).toBeInTheDocument()
    expect(screen.getByText('Пријављених: 7')).toBeInTheDocument()
    expect(screen.getByText('Смене: 2')).toBeInTheDocument()
  })

  it('tabsSwitchStatus', async () => {
    const list = vi.spyOn(actionsApi, 'list').mockResolvedValue([])
    const { router } = renderWithProviders(<ActionsPage />, { me, route: '/akcije' })

    const active = await screen.findByRole('button', { name: 'Активне' })
    const finished = screen.getByRole('button', { name: 'Завршене' })
    expect(active).toHaveAttribute('aria-pressed', 'true')
    expect(finished).toHaveAttribute('aria-pressed', 'false')
    expect(list).toHaveBeenCalledWith('ACTIVE')
    expect(await screen.findByText('Нема активних акција.')).toBeInTheDocument()

    await userEvent.click(finished)

    expect(router.state.location.search).toBe('?status=FINISHED')
    await vi.waitFor(() => expect(list).toHaveBeenLastCalledWith('FINISHED'))
    expect(screen.getByRole('button', { name: 'Завршене' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Активне' })).toHaveAttribute('aria-pressed', 'false')
    expect(await screen.findByText('Нема завршених акција.')).toBeInTheDocument()
  })

  it('fabOpensCreateSheet', async () => {
    vi.spyOn(actionsApi, 'list').mockResolvedValue([])
    renderWithProviders(<ActionsPage />, { me, route: '/akcije' })

    await userEvent.click(await screen.findByRole('button', { name: 'Нова акција' }))

    expect(await screen.findByRole('dialog', { name: 'Нова акција' })).toBeInTheDocument()
  })
})
