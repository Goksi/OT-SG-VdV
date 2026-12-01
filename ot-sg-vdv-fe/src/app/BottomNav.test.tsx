import { screen, within } from '@testing-library/react'
import { BottomNav } from '@/app/BottomNav'
import { usersApi } from '@/features/users/api'
import { renderWithProviders } from '@/test/render'
import type { MeResponse, UserResponse } from '@/types/api'

const coordinator: MeResponse = { id: 1, email: 'k@example.com', displayName: 'К', role: 'COORDINATOR', status: 'ACTIVE' }
const admin: MeResponse = { ...coordinator, id: 2, role: 'ADMINISTRATOR' }

function pendingUser(id: number): UserResponse {
  return { id, email: `p${id}@example.com`, displayName: `P${id}`, role: 'COORDINATOR', status: 'PENDING', createdAt: '2026-11-23T10:00:00Z' }
}

describe('BottomNav', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('coordinatorSeesNoUsersItem', () => {
    const list = vi.spyOn(usersApi, 'list')
    renderWithProviders(<BottomNav />, { me: coordinator })

    const nav = screen.getByRole('navigation', { name: 'Главна навигација' })
    expect(within(nav).getByRole('link', { name: /Активисти/ })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: /Акције/ })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: /Акредитације/ })).toBeInTheDocument()
    expect(within(nav).queryByRole('link', { name: /Корисници/ })).not.toBeInTheDocument()
    expect(within(nav).queryByRole('link', { name: /Експорти/ })).not.toBeInTheDocument()
    expect(list).not.toHaveBeenCalled()
  })

  it('adminSeesUsersItemWithPendingBadge', async () => {
    vi.spyOn(usersApi, 'list').mockResolvedValue([pendingUser(1), pendingUser(2), pendingUser(3)])
    renderWithProviders(<BottomNav />, { me: admin })

    const users = screen.getByRole('link', { name: /Корисници/ })
    expect(await within(users).findByText('3')).toBeInTheDocument()
    expect(usersApi.list).toHaveBeenCalledWith('PENDING')
  })

  it('adminWithNoPendingUsersHasNoBadge', async () => {
    const list = vi.spyOn(usersApi, 'list').mockResolvedValue([])
    renderWithProviders(<BottomNav />, { me: admin })

    await vi.waitFor(() => expect(list).toHaveBeenCalled())
    expect(within(screen.getByRole('link', { name: /Корисници/ })).queryByText(/\d/)).not.toBeInTheDocument()
  })

  it('adminSeesExportsAfterAccreditationsAndBeforeUsers', async () => {
    const list = vi.spyOn(usersApi, 'list').mockResolvedValue([])
    renderWithProviders(<BottomNav />, { me: admin })

    await vi.waitFor(() => expect(list).toHaveBeenCalled())
    const labels = screen.getAllByRole('link').map((l) => l.textContent?.replace(/\d+/g, ''))
    expect(labels).toEqual(['Активисти', 'Акције', 'Акредитације', 'Експорти', 'Корисници'])
  })
})
