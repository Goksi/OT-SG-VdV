import { screen, within } from '@testing-library/react'
import { AppShell } from '@/app/AppShell'
import { renderWithProviders } from '@/test/render'
import type { MeResponse } from '@/types/api'

const coordinator: MeResponse = { id: 1, email: 'k@example.com', displayName: 'К', role: 'COORDINATOR', status: 'ACTIVE' }

describe('AppShell', () => {
  it('headerHasMenuLeftOfLogout', () => {
    renderWithProviders(<AppShell />, { me: coordinator })

    const buttons = within(screen.getByRole('banner')).getAllByRole('button')
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Мени', 'Одјави се'])
  })
})
