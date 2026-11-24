import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/lib/api'
import { renderWithProviders } from '@/test/render'
import { AboutDialog } from './AboutDialog'
import { versionApi } from './api'

describe('AboutDialog', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('showsBothVersionsAndFooter', async () => {
    vi.spyOn(versionApi, 'get').mockResolvedValue({ version: '123-abc1234' })
    renderWithProviders(<AboutDialog open onOpenChange={() => {}} />)

    const dialog = screen.getByRole('dialog', { name: 'О апликацији' })
    expect(within(dialog).getByText('Фронтенд верзија')).toBeInTheDocument()
    expect(within(dialog).getByText('Бекенд верзија')).toBeInTheDocument()
    expect(within(dialog).getByText(import.meta.env.VITE_APP_VERSION)).toBeInTheDocument()
    expect(await within(dialog).findByText('123-abc1234')).toBeInTheDocument()
    expect(within(dialog).getByText('Студенти су победили <3')).toBeInTheDocument()
    expect(within(dialog).getByRole('img', { name: 'Студенти Старог града' })).toBeInTheDocument()
  })

  it('showsUnavailableWhenBackendFails', async () => {
    vi.spyOn(versionApi, 'get').mockRejectedValue(new ApiError(500, 'INTERNAL', []))
    renderWithProviders(<AboutDialog open onOpenChange={() => {}} />)

    expect(await screen.findByText('Недоступно')).toBeInTheDocument()
    expect(screen.getByText(import.meta.env.VITE_APP_VERSION)).toBeInTheDocument()
  })

  it('showsLoadingWhilePending', () => {
    vi.spyOn(versionApi, 'get').mockReturnValue(new Promise(() => {}))
    renderWithProviders(<AboutDialog open onOpenChange={() => {}} />)

    expect(screen.getByLabelText('Учитавање')).toBeInTheDocument()
  })

  it('closeButtonIs44pxAndCloses', async () => {
    vi.spyOn(versionApi, 'get').mockResolvedValue({ version: '123-abc1234' })
    const onOpenChange = vi.fn()
    renderWithProviders(<AboutDialog open onOpenChange={onOpenChange} />)

    const close = screen.getByRole('button', { name: 'Затвори' })
    expect(close).toHaveClass('min-h-11', 'min-w-11')
    await userEvent.click(close)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('doesNotRequestWhileClosed', () => {
    const get = vi.spyOn(versionApi, 'get')
    renderWithProviders(<AboutDialog open={false} onOpenChange={() => {}} />)

    expect(get).not.toHaveBeenCalled()
  })
})
