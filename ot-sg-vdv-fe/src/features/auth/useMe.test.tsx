import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { renderWithProviders } from '@/test/render'
import type { MeResponse } from '@/types/api'
import { authApi } from './api'
import { useLogout } from './useMe'

const me: MeResponse = { id: 1, email: 'k@example.com', displayName: 'К', role: 'COORDINATOR', status: 'ACTIVE' }

function LogoutButton() {
  const logout = useLogout()
  return (
    <button type="button" onClick={() => logout.mutate()}>
      out
    </button>
  )
}

describe('useLogout', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('signsOutLocallyWhenServerConfirms', async () => {
    vi.spyOn(authApi, 'logout').mockResolvedValue(undefined)
    const { queryClient } = renderWithProviders(<LogoutButton />, { me })

    await userEvent.click(screen.getByRole('button', { name: 'out' }))
    await vi.waitFor(() => expect(queryClient.getQueryData(queryKeys.me)).toBeNull())
  })

  /** Review finding: a failed logout (e.g. 403 CSRF) left the HttpOnly session alive while the UI showed /login. */
  it('keepsUserWhenLogoutFails', async () => {
    const logout = vi.spyOn(authApi, 'logout').mockRejectedValue(new ApiError(403, 'FORBIDDEN', []))
    const { queryClient } = renderWithProviders(<LogoutButton />, { me })

    await userEvent.click(screen.getByRole('button', { name: 'out' }))
    await vi.waitFor(() => expect(logout).toHaveBeenCalled())
    await new Promise((r) => setTimeout(r, 0))
    expect(queryClient.getQueryData(queryKeys.me)).toEqual(me)
  })
})
