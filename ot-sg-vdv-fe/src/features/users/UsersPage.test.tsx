import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { usersApi } from '@/features/users/api'
import { UsersPage } from '@/features/users/UsersPage'
import { renderWithProviders } from '@/test/render'
import type { MeResponse, UserResponse } from '@/types/api'

const me: MeResponse = { id: 1, email: 'ja@example.com', displayName: 'Ја Админ', role: 'ADMINISTRATOR', status: 'ACTIVE' }

function user(id: number, displayName: string, role: UserResponse['role'], status: UserResponse['status']): UserResponse {
  return { id, email: `u${id}@example.com`, displayName, role, status, createdAt: '2026-11-23T10:00:00Z' }
}

const users = [
  user(2, 'Пера Пендинг', 'COORDINATOR', 'PENDING'),
  user(1, 'Ја Админ', 'ADMINISTRATOR', 'ACTIVE'),
  user(3, 'Мика Координатор', 'COORDINATOR', 'ACTIVE'),
  user(4, 'Жика Админ', 'ADMINISTRATOR', 'ACTIVE'),
  user(5, 'Лаза Суспендован', 'COORDINATOR', 'SUSPENDED'),
]

function renderPage() {
  return renderWithProviders(<UsersPage />, { me })
}

async function row(name: string) {
  return within(await screen.findByRole('listitem', { name }))
}

function buttonNames(r: ReturnType<typeof within>) {
  return r.queryAllByRole('button').map((b: HTMLElement) => b.textContent)
}

describe('UsersPage', () => {
  beforeEach(() => {
    vi.spyOn(usersApi, 'list').mockResolvedValue(users)
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('pendingRowHasApproveAndReject', async () => {
    renderPage()
    const r = await row('Пера Пендинг')
    expect(r.getByText('Чека одобрење')).toBeInTheDocument()
    expect(buttonNames(r)).toEqual(['Одобри', 'Одбиј'])
  })

  it('coordinatorRowHasPromoteAndSuspend', async () => {
    renderPage()
    const r = await row('Мика Координатор')
    expect(r.getByText('Координатор')).toBeInTheDocument()
    expect(buttonNames(r)).toEqual(['Унапреди у администратора', 'Суспендуј'])
  })

  it('adminRowHasNoSuspend', async () => {
    renderPage()
    const r = await row('Жика Админ')
    expect(r.getByText('Администратор')).toBeInTheDocument()
    expect(buttonNames(r)).toEqual([])
  })

  it('suspendedRowHasReactivate', async () => {
    renderPage()
    const r = await row('Лаза Суспендован')
    expect(r.getByText('Суспендован')).toBeInTheDocument()
    expect(buttonNames(r)).toEqual(['Врати приступ'])
  })

  it('ownRowHasNoButtons', async () => {
    const own = [user(1, 'Ја Админ', 'COORDINATOR', 'ACTIVE')]
    vi.spyOn(usersApi, 'list').mockResolvedValue(own)
    renderPage()
    const r = await row('Ја Админ')
    expect(buttonNames(r)).toEqual([])
  })

  it('approveCallsMutation', async () => {
    const act = vi.spyOn(usersApi, 'act').mockResolvedValue({ ...users[0], status: 'ACTIVE' })
    renderPage()

    await userEvent.click((await row('Пера Пендинг')).getByRole('button', { name: 'Одобри' }))
    expect(act).toHaveBeenCalledWith(2, 'approve')
  })

  it('suspendAsksConfirmation', async () => {
    const act = vi.spyOn(usersApi, 'act').mockResolvedValue({ ...users[2], status: 'SUSPENDED' })
    renderPage()

    await userEvent.click((await row('Мика Координатор')).getByRole('button', { name: 'Суспендуј' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Суспендовати корисника?')).toBeInTheDocument()
    expect(act).not.toHaveBeenCalled()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Суспендуј' }))
    expect(act).toHaveBeenCalledWith(3, 'suspend')
  })

  it('statusChipFiltersList', async () => {
    renderPage()
    await screen.findByRole('listitem', { name: 'Пера Пендинг' })

    await userEvent.click(screen.getByRole('button', { name: 'На чекању' }))
    expect(screen.getByRole('button', { name: 'На чекању' })).toHaveAttribute('aria-pressed', 'true')
    expect(usersApi.list).toHaveBeenLastCalledWith('PENDING')
  })
})

