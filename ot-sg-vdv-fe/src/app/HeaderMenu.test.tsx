import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { versionApi } from '@/features/about/api'
import { renderWithProviders } from '@/test/render'
import { HeaderMenu } from './HeaderMenu'

describe('HeaderMenu', () => {
  beforeEach(() => {
    vi.spyOn(versionApi, 'get').mockResolvedValue({ version: '7' })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('listsOnlyAbout', async () => {
    renderWithProviders(<HeaderMenu />)

    await userEvent.click(screen.getByRole('button', { name: 'Мени' }))

    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual(['О апликацији'])
  })

  it('aboutOpensDialogAndPageStaysInteractive', async () => {
    renderWithProviders(<HeaderMenu />)

    await userEvent.click(screen.getByRole('button', { name: 'Мени' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'О апликацији' }))
    expect(await screen.findByRole('dialog', { name: 'О апликацији' })).toBeInTheDocument()
    expect(await screen.findByText('7')).toBeInTheDocument()

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(document.body.style.pointerEvents).not.toBe('none')

    await userEvent.click(screen.getByRole('button', { name: 'Мени' }))
    expect(screen.getByRole('menuitem', { name: 'О апликацији' })).toBeInTheDocument()
  })
})
