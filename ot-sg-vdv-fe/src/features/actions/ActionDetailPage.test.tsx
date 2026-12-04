import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { activistsApi } from '@/features/activists/api'
import { accreditationOrdersApi } from '@/features/accreditation-orders/api'
import { strings } from '@/i18n/strings'
import { ApiError } from '@/lib/api'
import { renderWithProviders } from '@/test/render'
import type {
  ActionDetail,
  ActivistDetail,
  ActivistRef,
  ActivistSummary,
  DraftEntry,
  MeResponse,
  ShiftView,
} from '@/types/api'
import { ActionDetailPage } from './ActionDetailPage'
import { actionsApi } from './api'

vi.mock('sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('sonner')>()),
  toast: { success: vi.fn(), error: vi.fn() },
}))

const me: MeResponse = { id: 1, email: 'k@example.com', displayName: 'К', role: 'COORDINATOR', status: 'ACTIVE' }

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
const jelena: ActivistRef = { ...marko, id: 2, firstName: 'Јелена', lastName: 'Јовић', gender: 'FEMALE' }

function summary(ref: ActivistRef): ActivistSummary {
  return {
    id: ref.id,
    firstName: ref.firstName,
    lastName: ref.lastName,
    phone: ref.phone,
    type: ref.type,
    gender: ref.gender,
    facultyOrProfession: null,
    trainingCompleted: false,
    accreditation: 'NOT_ORDERED',
    whatsappJoined: false,
    actionCount: 0,
  }
}

function action(over: Partial<ActionDetail> = {}, shifts?: ShiftView[]): ActionDetail {
  return {
    id: 5,
    name: 'Акција Дорћол',
    date: '2026-12-05',
    location: 'Дорћол',
    status: 'ACTIVE',
    finishedAt: null,
    shifts: shifts ?? [{ id: 10, number: 1, signups: [marko], teams: [] }],
    ...over,
  }
}

const twoShifts: ShiftView[] = [
  { id: 10, number: 1, signups: [marko], teams: [] },
  { id: 11, number: 2, signups: [jelena], teams: [] },
]

function renderPage(id = 5) {
  return renderWithProviders(<ActionDetailPage />, { me, route: `/akcije/${id}`, path: '/akcije/:id' })
}

describe('ActionDetailPage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('showsHeaderAndSignups', async () => {
    vi.spyOn(actionsApi, 'get').mockResolvedValue(action())
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Акција Дорћол' })).toBeInTheDocument()
    expect(screen.getByText('5. децембар 2026.')).toBeInTheDocument()
    expect(screen.getByText('Активна')).toBeInTheDocument()
    expect(screen.getByText('Пријављени (1)')).toBeInTheDocument()
    expect(screen.getByText('Марко Марковић')).toBeInTheDocument()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
  })

  it('unknownActionShowsMessage', async () => {
    vi.spyOn(actionsApi, 'get').mockRejectedValue(new ApiError(404, 'NOT_FOUND', []))
    renderPage(99)

    expect(await screen.findByRole('alert')).toHaveTextContent('Акција не постоји или је обрисана.')
  })

  it('shiftTabsOnlyWithTwoShifts', async () => {
    vi.spyOn(actionsApi, 'get').mockResolvedValue(action({}, twoShifts))
    renderPage()

    const tab1 = await screen.findByRole('tab', { name: 'Смена 1' })
    expect(screen.getByRole('tab', { name: 'Смена 2' })).toBeInTheDocument()
    expect(screen.getByText('Марко Марковић')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('tab', { name: 'Смена 2' }))

    expect(await screen.findByText('Јелена Јовић')).toBeInTheDocument()
    expect(tab1).toHaveAttribute('aria-selected', 'false')
  })

  it('removeSignupCallsDelete', async () => {
    vi.spyOn(actionsApi, 'get').mockResolvedValue(action())
    const remove = vi
      .spyOn(actionsApi, 'removeSignup')
      .mockResolvedValue(action({}, [{ id: 10, number: 1, signups: [], teams: [] }]))
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Уклони Марко Марковић' }))

    await vi.waitFor(() => expect(remove).toHaveBeenCalledWith(10, 1))
    expect(await screen.findByText('Пријављени (0)')).toBeInTheDocument()
    expect(screen.queryByText('Марко Марковић')).not.toBeInTheDocument()
  })

  it('pickerExcludesAlreadySignedUp', async () => {
    vi.spyOn(actionsApi, 'get').mockResolvedValue(action())
    vi.spyOn(activistsApi, 'list').mockResolvedValue({
      items: [summary(marko), summary(jelena)],
      page: 0,
      size: 50,
      totalElements: 2,
      hasNext: false,
    })
    const add = vi
      .spyOn(actionsApi, 'addSignups')
      .mockResolvedValue(action({}, [{ id: 10, number: 1, signups: [marko, jelena], teams: [] }]))
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Додај из листе' }))
    const dialog = await screen.findByRole('dialog', { name: 'Додај из листе' })

    const signed = await within(dialog).findByRole('checkbox', { name: /Марко Марковић/ })
    expect(signed).toBeDisabled()
    expect(within(dialog).getByText('већ пријављен')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Додај изабране (0)' })).toBeDisabled()

    await userEvent.click(within(dialog).getByRole('checkbox', { name: /Јелена Јовић/ }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Додај изабране (1)' }))

    await vi.waitFor(() => expect(add).toHaveBeenCalledWith(10, [2]))
    expect(await screen.findByText('Пријављени (2)')).toBeInTheDocument()
  })

  it('finishAsksConfirmation', async () => {
    vi.spyOn(actionsApi, 'get').mockResolvedValue(action())
    const finish = vi
      .spyOn(actionsApi, 'finish')
      .mockResolvedValue(action({ status: 'FINISHED', finishedAt: '2026-12-05T18:30:00Z' }))
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Заврши акцију' }))
    const dialog = await screen.findByRole('dialog')
    expect(
      within(dialog).getByText(
        'Након завршетка акција се више не може мењати. Сваки активиста добија +1 акцију за сваку смену у којој је у тиму.',
      ),
    ).toBeInTheDocument()
    expect(finish).not.toHaveBeenCalled()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Заврши акцију' }))

    await vi.waitFor(() => expect(finish).toHaveBeenCalledWith(5))
    expect(await screen.findByText(/^Акција је завршена /)).toBeInTheDocument()
  })

  it('finishConfirmDisabledWhilePending', async () => {
    vi.spyOn(actionsApi, 'get').mockResolvedValue(action())
    vi.spyOn(actionsApi, 'finish').mockReturnValue(new Promise(() => {}))
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Заврши акцију' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Заврши акцију' }))

    await vi.waitFor(() => expect(within(dialog).getByRole('button', { name: 'Заврши акцију' })).toBeDisabled())
  })

  it('finishConflictRefreshes', async () => {
    const get = vi
      .spyOn(actionsApi, 'get')
      .mockResolvedValueOnce(action())
      .mockResolvedValue(action({ status: 'FINISHED', finishedAt: '2026-12-05T18:30:00Z' }))
    vi.spyOn(actionsApi, 'finish').mockRejectedValue(new ApiError(409, 'ACTION_FINISHED', []))
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Заврши акцију' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Заврши акцију' }))

    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith('Акција је већ завршена.'))
    await vi.waitFor(() => expect(get).toHaveBeenCalledTimes(2))
    expect(await screen.findByText(/^Акција је завршена /)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Заврши акцију' })).not.toBeInTheDocument()
  })

  it('pasteButtonOpensImportSheet', async () => {
    vi.spyOn(actionsApi, 'get').mockResolvedValue(action())
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Налепи листу' }))
    expect(await screen.findByRole('dialog', { name: 'Налепи листу' })).toBeInTheDocument()
  })

  it('finishedActionIsReadOnly', async () => {
    const deleted: ActivistRef = { ...jelena, deleted: true }
    vi.spyOn(actionsApi, 'get').mockResolvedValue(
      action({ status: 'FINISHED', finishedAt: '2026-12-05T18:30:00Z' }, [
        { id: 10, number: 1, signups: [marko, deleted], teams: [] },
      ]),
    )
    renderPage()

    expect(await screen.findByText('Акција је завршена 5. децембар 2026.')).toBeInTheDocument()
    expect(screen.getByText('Завршена')).toBeInTheDocument()
    expect(screen.getByText('Јелена Јовић (обрисан)')).toBeInTheDocument()
    for (const name of ['Заврши акцију', 'Измени', 'Обриши', 'Додај из листе', 'Налепи листу', 'Копирај тимове']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
    expect(screen.queryByRole('button', { name: /^Уклони/ })).not.toBeInTheDocument()
  })

  it('finishedBannerUsesLocalDayOfTimestamp', async () => {
    const finishedAt = '2026-12-05T23:30:00Z'
    vi.spyOn(actionsApi, 'get').mockResolvedValue(action({ status: 'FINISHED', finishedAt }))
    renderPage()

    // 23:30 UTC is already the next day in Belgrade (TZ is pinned in vite.config.ts).
    expect(await screen.findByText('Акција је завршена 6. децембар 2026.')).toBeInTheDocument()
  })

  it('deleteActionNavigatesToList', async () => {
    vi.spyOn(actionsApi, 'get').mockResolvedValue(action())
    const remove = vi.spyOn(actionsApi, 'remove').mockResolvedValue(undefined)
    const { router } = renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Обриши' }))
    const dialog = await screen.findByRole('dialog', { name: 'Обрисати акцију?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Обриши' }))

    await vi.waitFor(() => expect(remove).toHaveBeenCalledWith(5))
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/akcije'))
    expect(toast.success).toHaveBeenCalledWith('Акција је обрисана')
  })

  describe('teams', () => {
    const withTeams: ShiftView[] = [
      {
        id: 10,
        number: 1,
        signups: [marko, jelena],
        teams: [
          { id: 100, number: 1, materialGiven: true, buildingTagGiven: false, members: [marko] },
          { id: 101, number: 2, materialGiven: false, buildingTagGiven: false, members: [] },
        ],
      },
    ]

    it('generateWithoutTeamsDoesNotAsk', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(
        action({}, [{ id: 10, number: 1, signups: [marko, jelena], teams: [] }]),
      )
      const generate = vi.spyOn(actionsApi, 'generateTeams').mockResolvedValue(action({}, withTeams))
      renderPage()

      await userEvent.click(await screen.findByRole('button', { name: 'Направи тимове' }))

      await vi.waitFor(() => expect(generate).toHaveBeenCalledWith(10))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(await screen.findByRole('region', { name: 'Тим 1' })).toBeInTheDocument()
    })

    it('regenerateWarnsAboutLosingFlags', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(action({}, withTeams))
      const generate = vi.spyOn(actionsApi, 'generateTeams').mockResolvedValue(action({}, withTeams))
      renderPage()

      await userEvent.click(await screen.findByRole('button', { name: 'Поново направи тимове' }))
      const dialog = await screen.findByRole('dialog')
      expect(
        within(dialog).getByText('Постојећи тимови и ознаке материјала/привеска биће обрисани.'),
      ).toBeInTheDocument()
      expect(generate).not.toHaveBeenCalled()

      await userEvent.click(within(dialog).getByRole('button', { name: 'Поново направи тимове' }))
      await vi.waitFor(() => expect(generate).toHaveBeenCalledWith(10))
    })

    it('generateIsDisabledWithoutSignups', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(action({}, [{ id: 10, number: 1, signups: [], teams: [] }]))
      renderPage()

      expect(await screen.findByRole('button', { name: 'Направи тимове' })).toBeDisabled()
    })

    it('newTeamCreatesEmptyTeam', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(action({}, withTeams))
      const create = vi.spyOn(actionsApi, 'createTeam').mockResolvedValue(action({}, withTeams))
      renderPage()

      await userEvent.click(await screen.findByRole('button', { name: '+ Нови тим' }))
      await vi.waitFor(() => expect(create).toHaveBeenCalledWith(10))
    })

    it('tapMoveCallsAssignAndShowsNewBoard', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(action({}, withTeams))
      const moved: ShiftView[] = [
        {
          ...withTeams[0]!,
          teams: [
            { ...withTeams[0]!.teams[0]!, members: [] },
            { ...withTeams[0]!.teams[1]!, members: [marko] },
          ],
        },
      ]
      const assign = vi.spyOn(actionsApi, 'assign').mockResolvedValue(action({}, moved))
      renderPage()

      const team1 = await screen.findByRole('region', { name: 'Тим 1' })
      await userEvent.click(within(team1).getByRole('button', { name: /Марко Марковић/ }))
      const sheet = await screen.findByRole('dialog')
      await userEvent.click(within(sheet).getByRole('button', { name: 'Тим 2' }))

      await vi.waitFor(() => expect(assign).toHaveBeenCalledWith(10, 1, 101))
      const team2 = await screen.findByRole('region', { name: 'Тим 2', hidden: true })
      expect(await within(team2).findByText('Марко Марковић')).toBeInTheDocument()
    })

    it('moveErrorShowsToast', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(action({}, withTeams))
      vi.spyOn(actionsApi, 'assign').mockRejectedValue(new ApiError(400, 'TEAM_NOT_IN_SHIFT', []))
      renderPage()

      const team1 = await screen.findByRole('region', { name: 'Тим 1' })
      await userEvent.click(within(team1).getByRole('button', { name: /Марко Марковић/ }))
      const sheet = await screen.findByRole('dialog')
      await userEvent.click(within(sheet).getByRole('button', { name: 'Тим 2' }))

      await vi.waitFor(() => expect(toast.error).toHaveBeenCalled())
    })

    it('checkboxAndDeleteCallBackend', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(action({}, withTeams))
      const patch = vi.spyOn(actionsApi, 'patchTeam').mockResolvedValue(action({}, withTeams))
      const del = vi.spyOn(actionsApi, 'deleteTeam').mockResolvedValue(action({}, withTeams))
      renderPage()

      const team1 = await screen.findByRole('region', { name: 'Тим 1' })
      await userEvent.click(within(team1).getByRole('checkbox', { name: 'Привезак дат' }))
      await vi.waitFor(() => expect(patch).toHaveBeenCalledWith(100, { buildingTagGiven: true }))

      const team2 = screen.getByRole('region', { name: 'Тим 2' })
      await userEvent.click(within(team2).getByRole('button', { name: 'Обриши тим' }))
      await vi.waitFor(() => expect(del).toHaveBeenCalledWith(101))
    })

    it('finishedActionBoardIsReadOnly', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(
        action({ status: 'FINISHED', finishedAt: '2026-12-05T18:30:00Z' }, withTeams),
      )
      renderPage()

      const team1 = await screen.findByRole('region', { name: 'Тим 1' })
      for (const cb of within(team1).getAllByRole('checkbox')) expect(cb).toBeDisabled()
      expect(screen.queryByRole('button', { name: 'Поново направи тимове' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: '+ Нови тим' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Обриши тим' })).not.toBeInTheDocument()
    })
  })

  describe('accreditation actions', () => {
    const member = (accreditation: ActivistRef['accreditation']): ActivistRef => ({ ...marko, accreditation })
    const board = (accreditation: ActivistRef['accreditation'], status: ActionDetail['status'] = 'ACTIVE') =>
      action(status === 'ACTIVE' ? {} : { status, finishedAt: '2026-12-05T18:30:00Z' }, [
        {
          id: 10,
          number: 1,
          signups: [member(accreditation)],
          teams: [
            {
              id: 100,
              number: 1,
              materialGiven: false,
              buildingTagGiven: false,
              members: [member(accreditation)],
            },
          ],
        },
      ])
    const detail = (accreditation: ActivistRef['accreditation']): ActivistDetail => ({
      ...summary(marko),
      accreditation,
      email: null,
      participations: [],
    })
    const draftEntry: DraftEntry = {
      activistId: 1,
      firstName: 'Марко',
      lastName: 'Марковић',
      facultyOrProfession: null,
      type: 'STUDENT',
    }
    async function openSheet() {
      const team1 = await screen.findByRole('region', { name: 'Тим 1' })
      await userEvent.click(within(team1).getByRole('button', { name: /Марко Марковић/ }))
      return screen.findByRole('dialog')
    }

    it('markGivenPutsGivenAndToasts', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(board('MADE'))
      vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([])
      vi.spyOn(activistsApi, 'get').mockResolvedValue(detail('MADE'))
      const update = vi.spyOn(activistsApi, 'update').mockResolvedValue(detail('GIVEN'))
      renderPage()

      const sheet = await openSheet()
      await userEvent.click(
        within(sheet).getByRole('button', {
          name: 'Акредитација дата активисти',
        }),
      )

      await vi.waitFor(() =>
        expect(update).toHaveBeenCalledWith(1, expect.objectContaining({ accreditation: 'GIVEN' })),
      )
      await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith('Акредитација је означена као дата.'))
    })

    it('markGivenStaleStateShowsChangedToast', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(board('MADE'))
      vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([])
      vi.spyOn(activistsApi, 'get').mockResolvedValue(detail('ORDERED'))
      const update = vi.spyOn(activistsApi, 'update')
      renderPage()

      const sheet = await openSheet()
      await userEvent.click(
        within(sheet).getByRole('button', {
          name: 'Акредитација дата активисти',
        }),
      )

      await vi.waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith('Стање акредитације се променило. Освежите страницу.'),
      )
      expect(update).not.toHaveBeenCalled()
    })

    it('addToOrderPostsDraftAndToasts', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(board('NOT_ORDERED'))
      vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([])
      const add = vi.spyOn(accreditationOrdersApi, 'add').mockResolvedValue([draftEntry])
      renderPage()

      const sheet = await openSheet()
      await userEvent.click(
        within(sheet).getByRole('button', {
          name: 'Додај акредитацију за наручивање',
        }),
      )

      await vi.waitFor(() => expect(add).toHaveBeenCalledWith([1]))
      await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith('Активиста је додат на списак за наручивање.'))
    })

    it('draftedMemberShowsAlreadyOnList', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(board('NOT_ORDERED'))
      vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([draftEntry])
      renderPage()

      const sheet = await openSheet()

      expect(await within(sheet).findByRole('button', { name: 'Већ на списку' })).toBeDisabled()
    })

    it('addToOrderErrorShowsToast', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(board('NOT_ORDERED'))
      vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([])
      vi.spyOn(accreditationOrdersApi, 'add').mockRejectedValue(new ApiError(409, 'ACCREDITATION_NOT_ORDERABLE', []))
      renderPage()

      const sheet = await openSheet()
      await userEvent.click(
        within(sheet).getByRole('button', {
          name: 'Додај акредитацију за наручивање',
        }),
      )

      await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith(strings.errors.ACCREDITATION_NOT_ORDERABLE))
    })

    it('addToOrderNotOrderableRefetchesAction', async () => {
      const get = vi.spyOn(actionsApi, 'get').mockResolvedValue(board('NOT_ORDERED'))
      vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([])
      vi.spyOn(accreditationOrdersApi, 'add').mockRejectedValue(new ApiError(409, 'ACCREDITATION_NOT_ORDERABLE', []))
      renderPage()

      const sheet = await openSheet()
      const callsBefore = get.mock.calls.length
      await userEvent.click(
        within(sheet).getByRole('button', {
          name: 'Додај акредитацију за наручивање',
        }),
      )

      await vi.waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(callsBefore))
    })

    it('finishedActionDoesNotLoadDraft', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(board('NOT_ORDERED', 'FINISHED'))
      const draft = vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([])
      renderPage()

      await screen.findByRole('region', { name: 'Тим 1' })
      expect(draft).not.toHaveBeenCalled()
    })
  })

  describe('accreditation legend', () => {
    const legendName = 'Значење ознака акредитације'
    const warned: ActivistRef = { ...marko, accreditation: 'NOT_ORDERED' }
    const team = (members: ActivistRef[]) => ({
      id: 100,
      number: 1,
      materialGiven: false,
      buildingTagGiven: false,
      members,
    })

    it('legendShownAboveTeamsWhenShiftHasWarning', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(
        action({}, [{ id: 10, number: 1, signups: [warned], teams: [team([warned])] }]),
      )
      renderPage()

      const legend = await screen.findByRole('list', { name: legendName })
      const heading = screen.getByRole('heading', { name: 'Тимови' })
      expect(legend.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    it('legendShownWhenOnlyUnassignedHasWarning', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(
        action({}, [{ id: 10, number: 1, signups: [warned, jelena], teams: [team([jelena])] }]),
      )
      renderPage()

      expect(await screen.findByRole('list', { name: legendName })).toBeInTheDocument()
    })

    it('legendOnlyForShiftWithWarnings', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(
        action({}, [
          { id: 10, number: 1, signups: [warned], teams: [team([warned])] },
          { id: 11, number: 2, signups: [jelena], teams: [{ ...team([jelena]), id: 101 }] },
        ]),
      )
      renderPage()

      const shift1 = await screen.findByRole('region', { name: 'Смена 1' })
      expect(within(shift1).getByRole('list', { name: legendName })).toBeInTheDocument()
      await userEvent.click(screen.getByRole('tab', { name: 'Смена 2' }))
      const shift2 = await screen.findByRole('region', { name: 'Смена 2' })
      expect(within(shift2).queryByRole('list', { name: legendName })).not.toBeInTheDocument()
    })

    it('legendHiddenWhenReadOnly', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(
        action({ status: 'FINISHED', finishedAt: '2026-12-05T18:30:00Z' }, [
          { id: 10, number: 1, signups: [warned], teams: [team([warned])] },
        ]),
      )
      renderPage()

      await screen.findByRole('heading', { name: 'Тимови' })
      expect(screen.queryByRole('list', { name: legendName })).not.toBeInTheDocument()
    })

    it('legendHiddenWithoutTeams', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(action({}, [{ id: 10, number: 1, signups: [warned], teams: [] }]))
      renderPage()

      await screen.findByText('Марко Марковић')
      expect(screen.queryByRole('list', { name: legendName })).not.toBeInTheDocument()
    })
  })

  describe('copyTeams', () => {
    const COPY = 'Копирај тимове'
    const S = '-'.repeat(25)
    const oneTeam = (members: ActivistRef[]): ShiftView[] => [
      {
        id: 10,
        number: 1,
        signups: [marko, jelena],
        teams: [{ id: 1, number: 1, materialGiven: false, buildingTagGiven: false, members }],
      },
    ]

    it('copyTeams_writesFormattedTextAndToasts', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(action({}, oneTeam([marko, jelena])))
      const user = userEvent.setup()
      const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
      renderPage()

      await user.click(await screen.findByRole('button', { name: COPY }))

      expect(write).toHaveBeenCalledWith([S, 'Тим 1:', 'Марко Марковић', 'Јелена Јовић', S].join('\n'))
      await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith('Тимови су копирани'))
    })

    it('copyTeams_showsErrorWhenWriteRejects', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(action({}, oneTeam([marko])))
      const user = userEvent.setup()
      vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))
      renderPage()

      await user.click(await screen.findByRole('button', { name: COPY }))

      await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith('Копирање није успело.'))
      expect(toast.success).not.toHaveBeenCalled()
    })

    it('copyTeams_showsErrorWhenClipboardMissing', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(action({}, oneTeam([marko])))
      const user = userEvent.setup()
      const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
      try {
        Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
        renderPage()

        await user.click(await screen.findByRole('button', { name: COPY }))

        await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith('Копирање није успело.'))
        expect(toast.success).not.toHaveBeenCalled()
      } finally {
        if (original) Object.defineProperty(navigator, 'clipboard', original)
        else delete (navigator as { clipboard?: unknown }).clipboard
      }
    })

    it('copyTeams_disabledWhenNoTeams', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(action())
      renderPage()

      expect(await screen.findByRole('button', { name: COPY })).toBeDisabled()
    })

    it('copyTeams_disabledWhenOnlyEmptyTeams', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(action({}, oneTeam([])))
      renderPage()

      expect(await screen.findByRole('button', { name: COPY })).toBeDisabled()
    })

    it('copyTeams_hiddenOnFinishedAction', async () => {
      vi.spyOn(actionsApi, 'get').mockResolvedValue(
        action({ status: 'FINISHED', finishedAt: '2026-12-05' }, oneTeam([marko])),
      )
      renderPage()

      await screen.findByRole('heading', { name: 'Акција Дорћол' })
      expect(screen.queryByRole('button', { name: COPY })).not.toBeInTheDocument()
    })
  })
})
