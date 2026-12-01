import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@/test/render'
import type { ActionDetail, ActivistRef, ShiftView } from '@/types/api'
import { ActionFormSheet } from './ActionFormSheet'
import { actionsApi } from './api'

const ref: ActivistRef = {
  id: 1,
  firstName: 'Марко',
  lastName: 'Марковић',
  phone: '+381641234567',
  type: 'STUDENT',
  gender: 'MALE',
  deleted: false,
  accreditation: 'GIVEN',
}

function action(shift2: Partial<ShiftView> = {}, shiftCount = 2): ActionDetail {
  const shifts: ShiftView[] = [{ id: 10, number: 1, signups: [], teams: [] }]
  if (shiftCount === 2) shifts.push({ id: 11, number: 2, signups: [], teams: [], ...shift2 })
  return { id: 5, name: 'Акција Дорћол', date: '2026-12-05', location: 'Дорћол', status: 'ACTIVE', finishedAt: null, shifts }
}

function renderSheet(props: Partial<Parameters<typeof ActionFormSheet>[0]> = {}) {
  const onOpenChange = vi.fn()
  const onSaved = vi.fn()
  renderWithProviders(<ActionFormSheet open onOpenChange={onOpenChange} onSaved={onSaved} {...props} />)
  return { onOpenChange, onSaved }
}

const WARNING = 'Смена 2 и њени пријављени и тимови биће обрисани.'

describe('ActionFormSheet', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('createActionValidates', async () => {
    const create = vi.spyOn(actionsApi, 'create')
    renderSheet()

    await userEvent.click(await screen.findByRole('button', { name: 'Сачувај' }))

    expect(screen.getAllByText('Обавезно поље.')).toHaveLength(3)
    expect(create).not.toHaveBeenCalled()
  })

  it('createsActionWithSelectedShiftCount', async () => {
    const create = vi.spyOn(actionsApi, 'create').mockResolvedValue(action())
    const { onSaved, onOpenChange } = renderSheet()

    await userEvent.type(await screen.findByLabelText('Назив'), ' Нова ')
    fireEvent.change(screen.getByLabelText('Датум'), { target: { value: '2026-12-05' } })
    await userEvent.type(screen.getByLabelText('Локација'), 'Дорћол')
    await userEvent.click(screen.getByRole('radio', { name: '2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Сачувај' }))

    await vi.waitFor(() =>
      expect(create).toHaveBeenCalledWith({ name: 'Нова', date: '2026-12-05', location: 'Дорћол', shiftCount: 2 }),
    )
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(onSaved).toHaveBeenCalled()
  })

  it('editingTo1ShiftWarnsWhenShift2HasData', async () => {
    renderSheet({ action: action({ signups: [ref] }) })

    expect(screen.queryByText(WARNING)).not.toBeInTheDocument()
    await userEvent.click(await screen.findByRole('radio', { name: '1' }))

    expect(screen.getByText(WARNING)).toBeInTheDocument()
  })

  it('noWarningWhenShift2IsEmpty', async () => {
    const update = vi.spyOn(actionsApi, 'update').mockResolvedValue(action({}, 1))
    renderSheet({ action: action() })

    await userEvent.click(await screen.findByRole('radio', { name: '1' }))
    expect(screen.queryByText(WARNING)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Сачувај' }))

    await vi.waitFor(() => expect(update).toHaveBeenCalledWith(5, expect.objectContaining({ shiftCount: 1 })))
    expect(screen.queryByRole('dialog', { name: 'Смањити на једну смену?' })).not.toBeInTheDocument()
  })

  it('confirmingShiftRemovalSendsPut', async () => {
    const update = vi.spyOn(actionsApi, 'update').mockResolvedValue(action({}, 1))
    renderSheet({ action: action({ signups: [ref] }) })

    await userEvent.click(await screen.findByRole('radio', { name: '1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Сачувај' }))
    expect(update).not.toHaveBeenCalled()

    await userEvent.click(await screen.findByRole('button', { name: 'Обриши смену 2' }))

    await vi.waitFor(() =>
      expect(update).toHaveBeenCalledWith(5, { name: 'Акција Дорћол', date: '2026-12-05', location: 'Дорћол', shiftCount: 1 }),
    )
  })

  it('cancellingShiftRemovalSendsNothing', async () => {
    const update = vi.spyOn(actionsApi, 'update')
    renderSheet({
      action: action({ teams: [{ id: 3, number: 1, materialGiven: false, buildingTagGiven: false, members: [] }] }),
    })

    await userEvent.click(await screen.findByRole('radio', { name: '1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Сачувај' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Откажи' }))

    expect(update).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Назив', { selector: 'input' })).toHaveValue('Акција Дорћол')
    expect(screen.getByRole('radio', { name: '1' })).toBeChecked()
  })
})
