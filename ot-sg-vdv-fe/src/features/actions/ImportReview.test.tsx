import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { activistsApi } from '@/features/activists/api'
import { ApiError } from '@/lib/api'
import { renderWithProviders } from '@/test/render'
import type { ActivistDetail, ActivistRef, ImportPreview } from '@/types/api'
import { ImportReview } from './ImportReview'

vi.mock('sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('sonner')>()),
  toast: { success: vi.fn(), error: vi.fn() },
}))

function ref(id: number, firstName: string, lastName: string): ActivistRef {
  return { id, firstName, lastName, phone: `+3816400000${id}`, type: 'STUDENT', gender: 'MALE', deleted: false }
}
const marko = ref(1, 'Марко', 'Марковић')
const jelena = ref(2, 'Јелена', 'Јовић')
const petar = ref(3, 'Петар', 'Петровић')
const ana = ref(4, 'Ана', 'Анић')
const ana2 = ref(5, 'Ана', 'Антић')

const preview: ImportPreview = {
  matched: [
    { line: '064 000 0001', activist: marko, alreadySignedUp: false },
    { line: 'Јелена Јовић', activist: jelena, alreadySignedUp: false },
  ],
  ambiguous: [
    {
      line: 'Ана',
      candidates: [
        { activist: ana, alreadySignedUp: false },
        { activist: ana2, alreadySignedUp: true },
      ],
    },
  ],
  notFound: [{ line: '065 999 8888', kind: 'PHONE', phone: '+381659998888' }],
}

function renderReview(p: ImportPreview = preview) {
  const onConfirm = vi.fn()
  renderWithProviders(<ImportReview preview={p} onConfirm={onConfirm} />)
  return { onConfirm }
}

function created(): ActivistDetail {
  return {
    ...petar,
    facultyOrProfession: null,
    trainingCompleted: false,
    accreditationMade: false,
    accreditationGiven: false,
    whatsappJoined: false,
    actionCount: 0,
    email: null,
    participations: [],
  }
}

async function fillCreateForm() {
  await userEvent.type(await screen.findByLabelText('Име'), 'Петар')
  await userEvent.type(screen.getByLabelText('Презиме'), 'Петровић')
  await userEvent.click(screen.getByRole('radio', { name: 'Студент' }))
  await userEvent.click(screen.getByRole('radio', { name: 'Мушко' }))
}

describe('ImportReview', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('groupsRenderedWithCounts', () => {
    renderReview()
    expect(screen.getByText('Пронађени (2)')).toBeInTheDocument()
    expect(screen.getByText('Нејасни (1)')).toBeInTheDocument()
    expect(screen.getByText('Нису пронађени (1)')).toBeInTheDocument()
    expect(screen.getByText('064 000 0001')).toBeInTheDocument()
  })

  it('confirmButtonShowsCount', () => {
    renderReview()
    expect(screen.getByRole('button', { name: 'Додај изабране (2)' })).toBeEnabled()
  })

  it('matchedTickedByDefaultAndUntickable', async () => {
    const { onConfirm } = renderReview()
    const box = screen.getByRole('checkbox', { name: /Марко Марковић/ })
    expect(box).toBeChecked()
    await userEvent.click(box)
    expect(box).not.toBeChecked()
    await userEvent.click(screen.getByRole('button', { name: 'Додај изабране (1)' }))
    expect(onConfirm).toHaveBeenCalledWith([2])
  })

  it('alreadySignedUpDisabledAndExcluded', async () => {
    const { onConfirm } = renderReview({
      ...preview,
      matched: [
        { line: 'a', activist: marko, alreadySignedUp: true },
        { line: 'b', activist: jelena, alreadySignedUp: false },
      ],
    })
    const box = screen.getByRole('checkbox', { name: /Марко Марковић/ })
    expect(box).toBeDisabled()
    expect(box).not.toBeChecked()
    expect(screen.getAllByText('већ пријављен').length).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole('button', { name: 'Додај изабране (1)' }))
    expect(onConfirm).toHaveBeenCalledWith([2])
  })

  it('ambiguousDefaultsToSkip', async () => {
    const { onConfirm } = renderReview()
    const group = screen.getByRole('radiogroup', { name: 'Ана' })
    expect(within(group).getByRole('radio', { name: 'Прескочи' })).toBeChecked()
    expect(within(group).getByRole('radio', { name: /Ана Антић/ })).toBeDisabled()
    expect(within(group).getByText('064 000 004')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Додај изабране (2)' }))
    expect(onConfirm).toHaveBeenCalledWith([1, 2])
  })

  it('ambiguousPickIncluded', async () => {
    const { onConfirm } = renderReview()
    await userEvent.click(screen.getByRole('radio', { name: /Ана Анић/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Додај изабране (3)' }))
    expect(onConfirm).toHaveBeenCalledWith([1, 2, 4])
  })

  it('confirmDisabledAtZero', () => {
    renderReview({ matched: [], ambiguous: [], notFound: [] })
    expect(screen.getByRole('button', { name: 'Додај изабране (0)' })).toBeDisabled()
  })

  it('quickCreatePrefillsPhone', async () => {
    renderReview()
    await userEvent.click(screen.getByRole('button', { name: 'Направи' }))
    expect(await screen.findByLabelText('Телефон')).toHaveValue('+381659998888')
  })

  it('quickCreatePrefillsName', async () => {
    renderReview({
      matched: [],
      ambiguous: [],
      notFound: [{ line: 'Саша Савић', kind: 'NAME', firstName: 'Саша', lastName: 'Савић' }],
    })
    await userEvent.click(screen.getByRole('button', { name: 'Направи' }))
    expect(await screen.findByLabelText('Име')).toHaveValue('Саша')
    expect(screen.getByLabelText('Презиме')).toHaveValue('Савић')
  })

  it('quickCreatedActivistJoinsMatched', async () => {
    vi.spyOn(activistsApi, 'create').mockResolvedValue(created())
    const { onConfirm } = renderReview()
    await userEvent.click(screen.getByRole('button', { name: 'Направи' }))
    await fillCreateForm()
    await userEvent.click(screen.getByRole('button', { name: 'Сачувај' }))

    expect(await screen.findByText('Пронађени (3)')).toBeInTheDocument()
    expect(screen.getByText('Нису пронађени (0)')).toBeInTheDocument()
    const confirm = await screen.findByRole('button', { name: 'Додај изабране (3)', hidden: true })
    await userEvent.click(confirm)
    expect(onConfirm).toHaveBeenCalledWith([1, 2, 3])
  })

  it('quickCreateConflictKeepsReview', async () => {
    vi.spyOn(activistsApi, 'create').mockRejectedValue(new ApiError(409, 'PHONE_TAKEN', []))
    renderReview()
    await userEvent.click(screen.getByRole('button', { name: 'Направи' }))
    await fillCreateForm()
    await userEvent.click(screen.getByRole('button', { name: 'Сачувај' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Активиста са овим бројем телефона већ постоји.')
    expect(screen.getByText('Пронађени (2)')).toBeInTheDocument()
    expect(screen.getByText('Нису пронађени (1)')).toBeInTheDocument()
  })
})
