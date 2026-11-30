import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { appRoutes } from '@/app/router'
import { queryKeys } from '@/lib/query-keys'
import { createTestQueryClient } from '@/test/render'
import type { MeResponse } from '@/types/api'

vi.mock('@/features/auth/google', () => ({ renderGoogleButton: vi.fn(() => () => {}) }))

const coordinator: MeResponse = { id: 1, email: 'k@example.com', displayName: 'Координатор', role: 'COORDINATOR', status: 'ACTIVE' }
const admin: MeResponse = { ...coordinator, id: 2, role: 'ADMINISTRATOR' }
const pending: MeResponse = { ...coordinator, id: 3, status: 'PENDING' }

function renderApp(route: string, me: MeResponse | null) {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(queryKeys.me, me)
  const router = createMemoryRouter(appRoutes, { initialEntries: [route] })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { router, queryClient }
}

function problem(status: number, code: string) {
  return new Response(JSON.stringify({ status, code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

describe('route guards', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    sessionStorage.clear()
  })

  it('phoneSeesInstallScreenOnLogin', async () => {
    vi.stubGlobal('navigator', {
      ...window.navigator,
      userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36',
    })
    renderApp('/login', null)
    expect(await screen.findByRole('dialog', { name: 'Инсталирајте апликацију' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Настави у претраживачу' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await screen.findByText('Општински тим Стари град')).toBeInTheDocument()
  })

  it('desktopSeesNoInstallScreen', async () => {
    renderApp('/login', null)
    expect(await screen.findByText('Општински тим Стари град')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('pendingUserRedirectedToPending', async () => {
    const { router } = renderApp('/aktivisti', pending)
    expect(await screen.findByText('Ваш налог чека одобрење администратора.')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/pending')
  })

  it('anonymousRedirectedToLogin', async () => {
    const { router } = renderApp('/akcije', null)
    expect(await screen.findByText('Општински тим Стари град')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('rootRedirectsToActivists', async () => {
    const { router } = renderApp('/', coordinator)
    expect(await screen.findByRole('heading', { level: 2, name: 'Активисти' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/aktivisti')
  })

  it('coordinatorBlockedFromUsers', async () => {
    const { router } = renderApp('/korisnici', coordinator)
    expect(await screen.findByRole('heading', { level: 2, name: 'Активисти' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/aktivisti')
  })

  it('coordinatorBlockedFromExports', async () => {
    const { router } = renderApp('/eksporti', coordinator)
    expect(await screen.findByRole('heading', { level: 2, name: 'Активисти' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/aktivisti')
  })

  it('activeUserOnLoginGoesToApp', async () => {
    const { router } = renderApp('/login', coordinator)
    expect(await screen.findByRole('heading', { level: 2, name: 'Активисти' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/aktivisti')
  })

  it('suspendedSessionShowsLoginWithMessage', async () => {
    // The admin's pending-users badge is the first API call; the backend answers it with a revoked session.
    vi.stubGlobal('fetch', vi.fn(async () => problem(401, 'ACCOUNT_SUSPENDED')))
    const { router, queryClient } = renderApp('/aktivisti', admin)

    expect(await screen.findByText('Ваш налог је суспендован.')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
    expect(queryClient.getQueryData(queryKeys.me)).toBeNull()
  })
})
