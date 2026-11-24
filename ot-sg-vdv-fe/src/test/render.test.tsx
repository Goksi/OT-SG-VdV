import { screen } from '@testing-library/react'
import { queryKeys } from '@/lib/query-keys'
import type { MeResponse } from '@/types/api'
import { renderWithProviders } from './render'

const coordinator: MeResponse = {
  id: 1,
  email: 'k@example.com',
  displayName: 'Координатор',
  role: 'COORDINATOR',
  status: 'ACTIVE',
}

describe('renderWithProviders', () => {
  it('seedsSignedInUser', () => {
    const { queryClient } = renderWithProviders(<p>садржај</p>, { me: coordinator })
    expect(screen.getByText('садржај')).toBeInTheDocument()
    expect(queryClient.getQueryData(queryKeys.me)).toEqual(coordinator)
  })

  it('seedsAnonymousUserAsNull', () => {
    const { queryClient } = renderWithProviders(<p>садржај</p>, { me: null })
    expect(queryClient.getQueryState(queryKeys.me)?.status).toBe('success')
    expect(queryClient.getQueryData(queryKeys.me)).toBeNull()
  })

  it('leavesMeUnsetByDefault', () => {
    const { queryClient } = renderWithProviders(<p>садржај</p>, { route: '/aktivisti' })
    expect(queryClient.getQueryState(queryKeys.me)).toBeUndefined()
  })
})
