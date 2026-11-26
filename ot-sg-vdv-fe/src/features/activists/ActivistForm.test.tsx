import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@/lib/api'
import { renderWithProviders } from '@/test/render'
import type { ActivistDetail, ActivistRequest } from '@/types/api'
import { ActivistFormSheet } from './ActivistFormSheet'
import { activistsApi } from './api'

const existing: ActivistDetail = {
  id: 7,
  firstName: 'Јована',
  lastName: 'Јовић',
  phone: '+381641234567',
  type: 'CITIZEN',
  gender: 'FEMALE',
  facultyOrProfession: 'Програмер',
  trainingCompleted: true,
  accreditation: 'NOT_ORDERED',
  whatsappJoined: true,
  actionCount: 4,
  email: 'jovana@example.com',
  participations: [],
}

function renderSheet(props: Partial<Parameters<typeof ActivistFormSheet>[0]> = {}) {
  const onOpenChange = vi.fn()
  const onSaved = vi.fn()
  renderWithProviders(<ActivistFormSheet open onOpenChange={onOpenChange} onSaved={onSaved} {...props} />)
  return { onOpenChange, onSaved }
}

async function fillRequired() {
  await userEvent.type(screen.getByLabelText('Име'), 'Марко')
  await userEvent.type(screen.getByLabelText('Презиме'), 'Марковић')
  await userEvent.type(screen.getByLabelText('Телефон'), '064 123 4567')
  await userEvent.click(screen.getByRole('radio', { name: 'Студент' }))
  await userEvent.click(screen.getByRole('radio', { name: 'Мушко' }))
}

describe('ActivistFormSheet', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('facultyLabelForStudent', async () => {
    renderSheet()
    await userEvent.click(await screen.findByRole('radio', { name: 'Студент' }))
    expect(screen.getByLabelText('Факултет')).toBeInTheDocument()
    expect(screen.queryByLabelText('Занимање')).not.toBeInTheDocument()
  })

  it('professionLabelForCitizen', async () => {
    renderSheet()
    await userEvent.click(await screen.findByRole('radio', { name: 'Грађанин' }))
    expect(screen.getByLabelText('Занимање')).toBeInTheDocument()
    expect(screen.queryByLabelText('Факултет')).not.toBeInTheDocument()
  })

  it('facultyFieldHiddenUntilTypeChosen', async () => {
    renderSheet()
    await screen.findByLabelText('Име')
    expect(screen.queryByLabelText('Факултет')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Занимање')).not.toBeInTheDocument()
  })

  it('switchingTypeClearsFacultyOrProfession', async () => {
    renderSheet()
    await userEvent.click(await screen.findByRole('radio', { name: 'Студент' }))
    await userEvent.type(screen.getByLabelText('Факултет'), 'ФОН')
    await userEvent.click(screen.getByRole('radio', { name: 'Грађанин' }))
    expect(screen.getByLabelText('Занимање')).toHaveValue('')
  })

  it('requiredErrorsShownClientSide', async () => {
    const create = vi.spyOn(activistsApi, 'create')
    renderSheet()
    await userEvent.click(await screen.findByRole('button', { name: 'Сачувај' }))

    expect(screen.getAllByText('Обавезно поље.')).toHaveLength(5)
    expect(screen.getByLabelText('Име')).toHaveAccessibleDescription('Обавезно поље.')
    expect(screen.getByLabelText('Презиме')).toHaveAccessibleDescription('Обавезно поље.')
    expect(screen.getByLabelText('Телефон')).toHaveAccessibleDescription('Обавезно поље.')
    expect(screen.getByRole('radiogroup', { name: 'Тип' })).toHaveAccessibleDescription('Обавезно поље.')
    expect(screen.getByRole('radiogroup', { name: 'Пол' })).toHaveAccessibleDescription('Обавезно поље.')
    expect(create).not.toHaveBeenCalled()
  })

  it('submitsRequestAndCloses', async () => {
    const create = vi.spyOn(activistsApi, 'create').mockResolvedValue({ ...existing, id: 9 })
    const { onOpenChange, onSaved } = renderSheet()
    await screen.findByLabelText('Име')
    await fillRequired()
    await userEvent.type(screen.getByLabelText('Факултет'), ' ФОН ')
    await userEvent.click(screen.getByRole('switch', { name: 'Прошао обуку' }))
    await userEvent.click(screen.getByRole('button', { name: 'Сачувај' }))

    const expected: ActivistRequest = {
      firstName: 'Марко',
      lastName: 'Марковић',
      email: null,
      phone: '064 123 4567',
      trainingCompleted: true,
      accreditation: 'NOT_ORDERED',
      whatsappJoined: false,
      type: 'STUDENT',
      facultyOrProfession: 'ФОН',
      gender: 'MALE',
    }
    expect(create).toHaveBeenCalledWith(expected)
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 9 })))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('accreditationDefaultsToNotOrdered', async () => {
    const create = vi.spyOn(activistsApi, 'create').mockResolvedValue({ ...existing, id: 9 })
    renderSheet({ initial: { firstName: 'А' } })
    expect(await screen.findByRole('combobox', { name: 'Акредитација' })).toHaveTextContent('Није наручена')
    await userEvent.type(screen.getByLabelText('Презиме'), 'Марковић')
    await userEvent.type(screen.getByLabelText('Телефон'), '064 123 4567')
    await userEvent.click(screen.getByRole('radio', { name: 'Студент' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Мушко' }))
    await userEvent.click(screen.getByRole('button', { name: 'Сачувај' }))
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ accreditation: 'NOT_ORDERED' }))
  })

  it('editKeepsAccreditation', async () => {
    const update = vi.spyOn(activistsApi, 'update').mockResolvedValue({ ...existing })
    renderSheet({ activist: { ...existing, accreditation: 'MADE' } })
    expect(await screen.findByRole('combobox', { name: 'Акредитација' })).toHaveTextContent('Направљена')
    await userEvent.click(screen.getByRole('button', { name: 'Сачувај' }))
    expect(update).toHaveBeenCalledWith(7, expect.objectContaining({ accreditation: 'MADE' }))
  })

  it('choosingAccreditationIsSent', async () => {
    const create = vi.spyOn(activistsApi, 'create').mockResolvedValue({ ...existing, id: 9 })
    renderSheet()
    await screen.findByLabelText('Име')
    await fillRequired()
    await userEvent.click(screen.getByRole('combobox', { name: 'Акредитација' }))
    await userEvent.click(screen.getByRole('option', { name: 'Код активисте' }))
    await userEvent.click(screen.getByRole('button', { name: 'Сачувај' }))
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ accreditation: 'GIVEN' }))
  })

  it('noAccreditationSwitches', async () => {
    renderSheet()
    await screen.findByLabelText('Име')
    expect(screen.queryByRole('switch', { name: /Акредитација/ })).not.toBeInTheDocument()
  })

  it('serverFieldErrorShown', async () => {
    vi.spyOn(activistsApi, 'create').mockRejectedValue(
      new ApiError(400, 'VALIDATION_FAILED', [{ field: 'phone', code: 'PHONE_INVALID' }]),
    )
    renderSheet()
    await screen.findByLabelText('Име')
    await fillRequired()
    await userEvent.click(screen.getByRole('button', { name: 'Сачувај' }))

    await vi.waitFor(() =>
      expect(screen.getByLabelText('Телефон')).toHaveAccessibleDescription('Неисправан број телефона.'),
    )
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('serverConflictShownInBox', async () => {
    vi.spyOn(activistsApi, 'create').mockRejectedValue(new ApiError(409, 'PHONE_TAKEN', []))
    const { onOpenChange } = renderSheet()
    await screen.findByLabelText('Име')
    await fillRequired()
    await userEvent.click(screen.getByRole('button', { name: 'Сачувај' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Активиста са овим бројем телефона већ постоји.')
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    expect(screen.getByLabelText('Име')).toHaveValue('Марко')
  })

  it('prefillFromInitial', async () => {
    renderSheet({ initial: { phone: '+381659998888', firstName: 'Петар' } })
    expect(await screen.findByLabelText('Телефон')).toHaveValue('+381659998888')
    expect(screen.getByLabelText('Име')).toHaveValue('Петар')
  })

  it('actionCountReadOnlyOnEdit', async () => {
    renderSheet({ activist: existing })
    expect(await screen.findByText('Измена активисте')).toBeInTheDocument()
    expect(screen.getByText('Број акција: 4')).toBeInTheDocument()
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Занимање')).toHaveValue('Програмер')
    expect(screen.getByLabelText('Телефон')).toHaveValue('064 123 4567')
    expect(within(screen.getByRole('radiogroup', { name: 'Пол' })).getByRole('radio', { name: 'Женско' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
  })

  it('editSendsUpdate', async () => {
    const update = vi.spyOn(activistsApi, 'update').mockResolvedValue(existing)
    renderSheet({ activist: existing })
    const last = await screen.findByLabelText('Презиме')
    await userEvent.clear(last)
    await userEvent.type(last, 'Петровић')
    await userEvent.click(screen.getByRole('button', { name: 'Сачувај' }))
    expect(update).toHaveBeenCalledWith(7, expect.objectContaining({ lastName: 'Петровић', type: 'CITIZEN' }))
  })

  it('requiredFieldsExposedToAssistiveTech', async () => {
    renderSheet()
    for (const label of ['Име', 'Презиме', 'Телефон']) {
      expect(await screen.findByLabelText(label)).toHaveAttribute('aria-required', 'true')
    }
    expect(screen.getByLabelText('Имејл')).not.toHaveAttribute('aria-required')
    expect(screen.getByRole('radiogroup', { name: 'Тип' })).toHaveAttribute('aria-required', 'true')
    expect(screen.getByRole('radiogroup', { name: 'Пол' })).toHaveAttribute('aria-required', 'true')
  })
})
