import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { ApiError } from '@/lib/api'
import { renderWithProviders } from '@/test/render'
import type { ActionDetail, ActivistRef, ImportPreview, ShiftView } from '@/types/api'
import { actionsApi } from './api'
import { PasteImportSheet } from './PasteImportSheet'

vi.mock('sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('sonner')>()),
  toast: { success: vi.fn(), error: vi.fn() },
}))

const marko: ActivistRef = {
  id: 1,
  firstName: 'Марко',
  lastName: 'Марковић',
  phone: '+381641234567',
  type: 'STUDENT',
  gender: 'MALE',
  deleted: false,
  accreditation: 'GIVEN',
}
const shift: ShiftView = { id: 10, number: 1, signups: [], teams: [] }
const preview: ImportPreview = {
  matched: [{ line: '064 123 4567', activist: marko, alreadySignedUp: false }],
  ambiguous: [],
  notFound: [],
}
const detail: ActionDetail = {
  id: 5,
  name: 'Акција',
  date: '2026-12-05',
  location: 'Дорћол',
  status: 'ACTIVE',
  finishedAt: null,
  shifts: [{ ...shift, signups: [marko] }],
}

function renderSheet() {
  const onOpenChange = vi.fn()
  const result = renderWithProviders(<PasteImportSheet open onOpenChange={onOpenChange} shift={shift} />)
  return { onOpenChange, ...result }
}

const LABEL = 'Налепите листу из WhatsApp-а (један број или име по реду)'

describe('PasteImportSheet', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('checkDisabledWhenEmpty', async () => {
    renderSheet()
    expect(await screen.findByRole('button', { name: 'Провери' })).toBeDisabled()
    await userEvent.type(screen.getByLabelText(LABEL), '064 123 4567')
    expect(screen.getByRole('button', { name: 'Провери' })).toBeEnabled()
  })

  it('previewThenConfirmAddsAndCloses', async () => {
    const importPreview = vi.spyOn(actionsApi, 'importPreview').mockResolvedValue(preview)
    const addSignups = vi.spyOn(actionsApi, 'addSignups').mockResolvedValue(detail)
    const { onOpenChange, queryClient } = renderSheet()

    await userEvent.type(await screen.findByLabelText(LABEL), '064 123 4567')
    await userEvent.click(screen.getByRole('button', { name: 'Провери' }))
    expect(importPreview).toHaveBeenCalledWith(10, '064 123 4567')
    expect(queryClient.getQueryData(['action', 5])).toBeUndefined()

    await userEvent.click(await screen.findByRole('button', { name: 'Додај изабране (1)' }))
    expect(addSignups).toHaveBeenCalledWith(10, [1])
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(toast.success).toHaveBeenCalledWith('Активисти су додати')
    expect(queryClient.getQueryData(['action', 5])).toEqual(detail)
  })

  it('addErrorToastsAndStaysOpen', async () => {
    vi.spyOn(actionsApi, 'importPreview').mockResolvedValue(preview)
    vi.spyOn(actionsApi, 'addSignups').mockRejectedValue(new ApiError(409, 'ACTION_FINISHED', []))
    const { onOpenChange } = renderSheet()

    await userEvent.type(await screen.findByLabelText(LABEL), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Провери' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Додај изабране (1)' }))

    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Додај изабране (1)' })).toBeInTheDocument()
  })

  it('textareaIsCappedAt20000', async () => {
    renderSheet()
    expect(await screen.findByLabelText(LABEL)).toHaveAttribute('maxlength', '20000')
  })

  it('backReturnsToTextKeepingIt', async () => {
    vi.spyOn(actionsApi, 'importPreview').mockResolvedValue(preview)
    renderSheet()
    await userEvent.type(await screen.findByLabelText(LABEL), 'abc')
    await userEvent.click(screen.getByRole('button', { name: 'Провери' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Назад' }))
    expect(screen.getByLabelText(LABEL)).toHaveValue('abc')
  })
})
