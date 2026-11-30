import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { ApiError, errorMessage } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { renderWithProviders } from '@/test/render'
import { activistsApi } from './api'
import { ExportActivistsDialog } from './ExportActivistsDialog'

vi.mock('sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('sonner')>()),
  toast: { success: vi.fn(), error: vi.fn() },
}))

function setup() {
  const onOpenChange = vi.fn()
  renderWithProviders(<ExportActivistsDialog open onOpenChange={onOpenChange} />)
  return onOpenChange
}

describe('ExportActivistsDialog', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('export_sendsFalseByDefault', async () => {
    const exp = vi.spyOn(activistsApi, 'export').mockResolvedValue()
    const onOpenChange = setup()

    await userEvent.click(screen.getByRole('button', { name: 'Експортуј' }))

    expect(exp).toHaveBeenCalledWith(false)
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('export_sendsTrueWhenChecked', async () => {
    const exp = vi.spyOn(activistsApi, 'export').mockResolvedValue()
    setup()

    await userEvent.click(screen.getByRole('checkbox', { name: 'Само активисти са бар једном акцијом' }))
    await userEvent.click(screen.getByRole('button', { name: 'Експортуј' }))

    expect(exp).toHaveBeenCalledWith(true)
  })

  it('export_disablesConfirmWhilePending', async () => {
    const exp = vi.spyOn(activistsApi, 'export').mockReturnValue(new Promise(() => {}))
    setup()

    await userEvent.click(screen.getByRole('button', { name: 'Експортуј' }))

    const pending = await screen.findByRole('button', { name: 'Експортујем…' })
    expect(pending).toBeDisabled()
    await userEvent.click(pending)
    expect(exp).toHaveBeenCalledTimes(1)
  })

  it('export_showsErrorToastAndStaysOpen', async () => {
    const err = new ApiError(401, 'UNAUTHENTICATED', [])
    vi.spyOn(activistsApi, 'export').mockRejectedValue(err)
    const onOpenChange = setup()

    await userEvent.click(screen.getByRole('button', { name: 'Експортуј' }))

    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith(errorMessage(err)))
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    expect(await screen.findByRole('button', { name: 'Експортуј' })).toBeEnabled()
  })

  it('invalidatesExportHistoryAfterSuccess', async () => {
    vi.spyOn(activistsApi, 'export').mockResolvedValue()
    const onOpenChange = vi.fn()
    const { queryClient } = renderWithProviders(<ExportActivistsDialog open onOpenChange={onOpenChange} />)
    queryClient.setQueryData(queryKeys.exports(0, 20), { items: [] })

    await userEvent.click(screen.getByRole('button', { name: 'Експортуј' }))

    await vi.waitFor(() => expect(queryClient.getQueryState(queryKeys.exports(0, 20))?.isInvalidated).toBe(true))
  })

  it('invalidatesExportHistoryAfterFailure', async () => {
    vi.spyOn(activistsApi, 'export').mockRejectedValue(new ApiError(500, 'INTERNAL', []))
    const { queryClient } = renderWithProviders(<ExportActivistsDialog open onOpenChange={vi.fn()} />)
    queryClient.setQueryData(queryKeys.exports(0, 20), { items: [] })

    await userEvent.click(screen.getByRole('button', { name: 'Експортуј' }))

    await vi.waitFor(() => expect(queryClient.getQueryState(queryKeys.exports(0, 20))?.isInvalidated).toBe(true))
  })

  it('cancel_closesWithoutExport', async () => {
    const exp = vi.spyOn(activistsApi, 'export').mockResolvedValue()
    const onOpenChange = setup()

    await userEvent.click(screen.getByRole('button', { name: 'Откажи' }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(exp).not.toHaveBeenCalled()
  })
})
