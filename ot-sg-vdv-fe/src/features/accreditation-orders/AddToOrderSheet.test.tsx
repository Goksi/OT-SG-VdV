import * as React from 'react'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { activistsApi } from '@/features/activists/api'
import { ApiError } from '@/lib/api'
import { strings } from '@/i18n/strings'
import { renderWithProviders } from '@/test/render'
import type { ActivistSummary } from '@/types/api'
import { accreditationOrdersApi } from './api'
import { AddToOrderSheet } from './AddToOrderSheet'

vi.mock('sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('sonner')>()),
  toast: { success: vi.fn(), error: vi.fn() },
}))

function summary(id: number, firstName: string): ActivistSummary {
  return {
    id,
    firstName,
    lastName: 'Марковић',
    phone: '+381641234567',
    type: 'STUDENT',
    gender: 'MALE',
    facultyOrProfession: null,
    trainingCompleted: false,
    accreditation: 'NOT_ORDERED',
    whatsappJoined: false,
  } as ActivistSummary
}

function Harness({ drafted = new Set<number>() }: { drafted?: ReadonlySet<number> }) {
  const [open, setOpen] = React.useState(true)
  return (
    <>
      <span>{open ? 'open' : 'closed'}</span>
      <AddToOrderSheet open={open} onOpenChange={setOpen} drafted={drafted} />
    </>
  )
}

describe('AddToOrderSheet', () => {
  let list: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    list = vi.spyOn(activistsApi, 'list').mockResolvedValue({
      items: [summary(1, 'Ана'), summary(2, 'Бора'), summary(3, 'Цана')],
      page: 0,
      size: 50,
      total: 3,
      hasNext: false,
    } as never)
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('listsOnlyNotOrderedActivists', async () => {
    renderWithProviders(<Harness />)
    await screen.findByRole('checkbox', { name: /Ана/ })
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ accreditation: 'NOT_ORDERED' }), expect.anything())
  })

  it('disablesAlreadyDrafted', async () => {
    renderWithProviders(<Harness drafted={new Set([1])} />)
    const box = await screen.findByRole('checkbox', { name: /Ана/ })
    expect(box).toBeDisabled()
    expect(screen.getByText('Већ на списку')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /Бора/ })).toBeEnabled()
  })

  it('addsSelectedAndCloses', async () => {
    const add = vi.spyOn(accreditationOrdersApi, 'add').mockResolvedValue([])
    renderWithProviders(<Harness />)
    await userEvent.click(await screen.findByRole('checkbox', { name: /Бора/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Цана/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Додај (2)' }))
    await vi.waitFor(() => expect(add).toHaveBeenCalledWith([2, 3]))
    expect(await screen.findByText('closed')).toBeInTheDocument()
  })

  it('showsConflictError', async () => {
    vi.spyOn(accreditationOrdersApi, 'add').mockRejectedValue(new ApiError(409, 'ACCREDITATION_NOT_ORDERABLE', []))
    renderWithProviders(<Harness />)
    await userEvent.click(await screen.findByRole('checkbox', { name: /Бора/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Додај (1)' }))
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith(strings.errors.ACCREDITATION_NOT_ORDERABLE))
    expect(screen.getByText('open')).toBeInTheDocument()
  })
})
