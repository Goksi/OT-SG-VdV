import * as React from 'react'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { activistsApi } from '@/features/activists/api'
import { renderWithProviders } from '@/test/render'
import type { ActivistSummary, ShiftView } from '@/types/api'
import { SignupPickerSheet } from './SignupPickerSheet'

vi.mock('sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('sonner')>()),
  toast: { success: vi.fn(), error: vi.fn() },
}))

function summary(id: number, phone: string): ActivistSummary {
  return {
    id,
    firstName: 'Петар',
    lastName: 'Марковић',
    phone,
    type: 'STUDENT',
    gender: 'MALE',
    facultyOrProfession: null,
    trainingCompleted: false,
    accreditationMade: false,
    accreditationGiven: false,
    whatsappJoined: false,
  } as ActivistSummary
}

const shift: ShiftView = { id: 10, number: 1, signups: [], teams: [] }

function Harness() {
  const [open, setOpen] = React.useState(true)
  return (
    <>
      <button onClick={() => setOpen(true)}>reopen</button>
      <SignupPickerSheet open={open} onOpenChange={setOpen} shift={shift} />
    </>
  )
}

describe('SignupPickerSheet', () => {
  beforeEach(() => {
    vi.spyOn(activistsApi, 'list').mockResolvedValue({
      items: [summary(1, '+381641234567'), summary(2, '+381657654321')],
      page: 0,
      size: 50,
      total: 2,
      hasNext: false,
    } as never)
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('rowsShowFormattedPhoneToTellNamesApart', async () => {
    renderWithProviders(<Harness />)
    expect(await screen.findByText('064 123 4567')).toBeInTheDocument()
    expect(screen.getByText('065 765 4321')).toBeInTheDocument()
  })

  it('dismissingResetsSelectionAndSearch', async () => {
    renderWithProviders(<Harness />)
    await userEvent.click(await screen.findByRole('checkbox', { name: /064 123 4567/ }))
    await userEvent.type(screen.getByLabelText('Претрага активиста'), 'Пет')
    expect(screen.getByRole('button', { name: 'Додај изабране (1)' })).toBeEnabled()

    await userEvent.keyboard('{Escape}')
    await userEvent.click(await screen.findByRole('button', { name: 'reopen', hidden: true }))

    expect(await screen.findByRole('button', { name: 'Додај изабране (0)' })).toBeDisabled()
    expect(screen.getByLabelText('Претрага активиста')).toHaveValue('')
    expect(screen.getByRole('checkbox', { name: /064 123 4567/ })).not.toBeChecked()
  })
})
