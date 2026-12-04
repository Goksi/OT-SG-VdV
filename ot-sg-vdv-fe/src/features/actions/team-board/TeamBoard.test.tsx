import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ActivistRef, ShiftView } from '@/types/api'
import { TeamBoard } from './TeamBoard'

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
const jelena: ActivistRef = { ...marko, id: 2, firstName: 'Јелена', lastName: 'Јовић', gender: 'FEMALE', type: 'CITIZEN' }
const petar: ActivistRef = { ...marko, id: 3, firstName: 'Петар', lastName: 'Петровић' }

const shift: ShiftView = {
  id: 10,
  number: 1,
  signups: [marko, jelena, petar],
  teams: [
    { id: 100, number: 1, materialGiven: false, buildingTagGiven: false, members: [marko] },
    { id: 101, number: 2, materialGiven: false, buildingTagGiven: false, members: [jelena] },
    { id: 102, number: 3, materialGiven: false, buildingTagGiven: false, members: [] },
  ],
}

const withMembers = (a: ActivistRef, b: ActivistRef, c: ActivistRef): ShiftView => ({
  ...shift,
  signups: [a, b, c],
  teams: [
    { ...shift.teams[0]!, members: [a] },
    { ...shift.teams[1]!, members: [b] },
    shift.teams[2]!,
  ],
})

function setup(over: {
    shift?: ShiftView
    shiftCount?: number
    readOnly?: boolean
    deleting?: boolean
    drafted?: ReadonlySet<number>
    accreditationBusy?: boolean
  } = {}) {
  const handlers = {
    onMove: vi.fn(),
    onDeleteTeam: vi.fn(),
    onPatchTeam: vi.fn(),
    onMarkGiven: vi.fn(),
    onAddToOrder: vi.fn(),
  }
  render(
    <TeamBoard
      shift={over.shift ?? shift}
      shiftCount={over.shiftCount ?? 1}
      readOnly={over.readOnly ?? false}
      deleting={over.deleting ?? false}
      drafted={over.drafted ?? new Set()}
      accreditationBusy={over.accreditationBusy ?? false}
      {...handlers}
    />,
  )
  return handlers
}

const chip = (name: RegExp | string) => screen.getByRole('button', { name })

describe('TeamBoard', () => {
  it('unassignedColumnListsSignupsWithoutTeam', () => {
    setup()
    const col = screen.getByRole('region', { name: 'Нераспоређени' })
    expect(within(col).getByText('Петар Петровић')).toBeInTheDocument()
    expect(within(col).queryByText('Марко Марковић')).not.toBeInTheDocument()
    expect(within(col).queryByText('Јелена Јовић')).not.toBeInTheDocument()
  })

  it('tapOpensMoveSheetWithOtherTeams', async () => {
    setup()
    await userEvent.click(chip(/Марко Марковић/))

    const sheet = await screen.findByRole('dialog', { name: 'Марко Марковић' })
    expect(within(sheet).getByRole('button', { name: 'Тим 2' })).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'Тим 3' })).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'Нераспоређени' })).toBeInTheDocument()
    expect(within(sheet).queryByRole('button', { name: 'Тим 1' })).not.toBeInTheDocument()
  })

  it('tapToMoveCallsOnMove', async () => {
    const h = setup()
    await userEvent.click(chip(/Марко Марковић/))
    const sheet = await screen.findByRole('dialog')
    await userEvent.click(within(sheet).getByRole('button', { name: 'Тим 2' }))

    expect(h.onMove).toHaveBeenCalledExactlyOnceWith(1, 101)
    await vi.waitFor(() => expect(sheet).toHaveAttribute('data-state', 'closed'))
  })

  it('moveToUnassigned', async () => {
    const h = setup()
    await userEvent.click(chip(/Марко Марковић/))
    const sheet = await screen.findByRole('dialog')
    await userEvent.click(within(sheet).getByRole('button', { name: 'Нераспоређени' }))

    expect(h.onMove).toHaveBeenCalledExactlyOnceWith(1, null)
  })

  it('unassignedMemberCanMoveButNotToUnassigned', async () => {
    setup()
    await userEvent.click(chip(/Петар Петровић/))
    const sheet = await screen.findByRole('dialog')
    expect(within(sheet).queryByRole('button', { name: 'Нераспоређени' })).not.toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'Тим 1' })).toBeInTheDocument()
  })

  it('labelsUseShiftPrefixWithTwoShifts', () => {
    setup({ shiftCount: 2 })
    expect(screen.getByRole('region', { name: 'Смена 1 · Тим 1' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Тим 1' })).not.toBeInTheDocument()
  })

  it('emptyTeamHasDelete', async () => {
    const h = setup()
    const team = screen.getByRole('region', { name: 'Тим 3' })
    expect(within(team).getByText('Празан тим')).toBeInTheDocument()
    await userEvent.click(within(team).getByRole('button', { name: 'Обриши тим' }))
    expect(h.onDeleteTeam).toHaveBeenCalledExactlyOnceWith(102)
  })

  it('nonEmptyTeamHasNoDelete', () => {
    setup()
    expect(within(screen.getByRole('region', { name: 'Тим 1' })).queryByRole('button', { name: 'Обриши тим' })).toBeNull()
  })

  it('checkboxesPatch', async () => {
    const h = setup()
    const team = screen.getByRole('region', { name: 'Тим 1' })
    await userEvent.click(within(team).getByRole('checkbox', { name: 'Материјал дат' }))
    expect(h.onPatchTeam).toHaveBeenLastCalledWith(100, { materialGiven: true })
    await userEvent.click(within(team).getByRole('checkbox', { name: 'Привезак дат' }))
    expect(h.onPatchTeam).toHaveBeenLastCalledWith(100, { buildingTagGiven: true })
  })

  it('readOnlyDisablesEverything', async () => {
    setup({ readOnly: true })
    await userEvent.click(screen.getByText('Марко Марковић'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    for (const cb of screen.getAllByRole('checkbox')) expect(cb).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Обриши тим' })).not.toBeInTheDocument()
  })

  it('deletedMemberMarked', () => {
    const gone: ActivistRef = { ...marko, deleted: true }
    setup({ shift: { ...shift, signups: [gone], teams: [{ ...shift.teams[0]!, members: [gone] }] } })
    expect(screen.getByText('Марко Марковић (обрисан)')).toBeInTheDocument()
  })

  it('showsTypeAndGenderMarkers', () => {
    setup()
    const c = chip(/Јелена Јовић/)
    expect(within(c).getByText('Г')).toBeInTheDocument()
    expect(within(c).getByText('Ж')).toBeInTheDocument()
  })

  it('enterOpensSheetSpaceDoesNot', async () => {
    setup()
    chip(/Марко Марковић/).focus()
    await userEvent.keyboard(' ')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    // Space started a keyboard drag; Escape cancels it.
    await userEvent.keyboard('{Escape}')
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByRole('dialog', { name: 'Марко Марковић' })).toBeInTheDocument()
  })

  it('deleteButtonDisabledWhileDeleting', () => {
    setup({ deleting: true })
    expect(screen.getByRole('button', { name: 'Обриши тим' })).toBeDisabled()
  })

  it('screenReaderInstructionsMentionEnter', () => {
    setup()
    const id = chip(/Марко Марковић/).getAttribute('aria-describedby')
    expect(document.getElementById(id!)).toHaveTextContent('Enter отвара избор тима.')
  })
  describe('accreditation warnings', () => {
    const red = { name: 'Акредитација није наручена' }
    const yellow = { name: 'Понети акредитацију' }
    it('teamMembersShowWarningByState', () => {
      setup({ shift: withMembers({ ...marko, accreditation: 'NOT_ORDERED' }, { ...jelena, accreditation: 'MADE' }, petar) })
      expect(within(screen.getByRole('region', { name: 'Тим 1' })).getByRole('img', red)).toBeInTheDocument()
      expect(within(screen.getByRole('region', { name: 'Тим 2' })).getByRole('img', yellow)).toBeInTheDocument()
    })

    it('noWarningForOrderedOrGiven', () => {
      setup({ shift: withMembers({ ...marko, accreditation: 'ORDERED' }, jelena, petar) })
      expect(screen.queryAllByRole('img')).toHaveLength(0)
    })

    it('unassignedMemberShowsWarning', () => {
      setup({ shift: withMembers(marko, jelena, { ...petar, accreditation: 'NOT_ORDERED' }) })
      expect(within(screen.getByRole('region', { name: 'Нераспоређени' })).getByRole('img', red)).toBeInTheDocument()
    })

    it('deletedMemberStillShowsWarning', () => {
      const gone: ActivistRef = { ...marko, deleted: true, accreditation: 'MADE' }
      setup({ shift: { ...shift, signups: [gone], teams: [{ ...shift.teams[0]!, members: [gone] }] } })
      const team = screen.getByRole('region', { name: 'Тим 1' })
      expect(within(team).getByText('Марко Марковић (обрисан)')).toBeInTheDocument()
      expect(within(team).getByRole('img', yellow)).toBeInTheDocument()
    })

    it('readOnlyBoardShowsNoWarnings', () => {
      setup({ readOnly: true, shift: withMembers({ ...marko, accreditation: 'NOT_ORDERED' }, { ...jelena, accreditation: 'MADE' }, petar) })
      expect(screen.queryAllByRole('img')).toHaveLength(0)
    })

    it('chipStillOpensMoveSheetWithWarning', async () => {
      setup({ shift: withMembers({ ...marko, accreditation: 'NOT_ORDERED' }, jelena, petar) })
      await userEvent.click(chip(/Марко Марковић/))
      const sheet = await screen.findByRole('dialog', { name: /Марко Марковић/ })
      expect(within(sheet).getByRole('button', { name: 'Тим 2' })).toBeInTheDocument()
    })
  })

  describe('accreditation button', () => {
    const markGiven = { name: 'Акредитација дата активисти' }
    const addToOrder = { name: 'Додај акредитацију за наручивање' }
    const openSheet = async (member: ActivistRef) => {
      const h = setup({ shift: withMembers(member, jelena, petar) })
      await userEvent.click(chip(/Марко Марковић/))
      return { h, sheet: await screen.findByRole('dialog') }
    }

    it('yellowMemberCanMarkGiven', async () => {
      const { h, sheet } = await openSheet({ ...marko, accreditation: 'MADE' })
      expect(within(sheet).getByText('Акредитација је направљена, али још није дата активисти.')).toBeInTheDocument()
      await userEvent.click(within(sheet).getByRole('button', markGiven))
      expect(h.onMarkGiven).toHaveBeenCalledExactlyOnceWith(1)
      await vi.waitFor(() => expect(sheet).toHaveAttribute('data-state', 'closed'))
    })

    it('redMemberCanBeAddedToOrder', async () => {
      const { h, sheet } = await openSheet({ ...marko, accreditation: 'NOT_ORDERED' })
      expect(within(sheet).getByText('Акредитација није наручена.')).toBeInTheDocument()
      await userEvent.click(within(sheet).getByRole('button', addToOrder))
      expect(h.onAddToOrder).toHaveBeenCalledExactlyOnceWith(1)
      await vi.waitFor(() => expect(sheet).toHaveAttribute('data-state', 'closed'))
    })

    it('redMemberAlreadyDraftedShowsDisabledAlreadyOnList', async () => {
      const h = setup({ shift: withMembers({ ...marko, accreditation: 'NOT_ORDERED' }, jelena, petar), drafted: new Set([1]) })
      await userEvent.click(chip(/Марко Марковић/))
      const sheet = await screen.findByRole('dialog')
      expect(
        within(sheet).getByText('Акредитација није наручена. Активиста је већ на списку за наручивање.'),
      ).toBeInTheDocument()
      expect(within(sheet).getByRole('button', { name: 'Већ на списку' })).toBeDisabled()
      expect(within(sheet).queryByRole('button', addToOrder)).not.toBeInTheDocument()
      expect(h.onAddToOrder).not.toHaveBeenCalled()
    })

    it.each(['ORDERED', 'GIVEN'] as const)('noAccreditationButtonFor%s', async (accreditation) => {
      const { sheet } = await openSheet({ ...marko, accreditation })
      expect(within(sheet).queryByRole('button', markGiven)).not.toBeInTheDocument()
      expect(within(sheet).queryByRole('button', addToOrder)).not.toBeInTheDocument()
      expect(within(sheet).getByRole('button', { name: 'Тим 2' })).toBeInTheDocument()
    })

    it('deletedMemberGetsNoAccreditationButton', async () => {
      const { sheet } = await openSheet({ ...marko, deleted: true, accreditation: 'MADE' })
      expect(within(sheet).queryByRole('button', markGiven)).not.toBeInTheDocument()
    })

    it('accreditationButtonDisabledWhileBusy', async () => {
      const h = setup({ shift: withMembers({ ...marko, accreditation: 'MADE' }, jelena, petar), accreditationBusy: true })
      await userEvent.click(chip(/Марко Марковић/))
      const sheet = await screen.findByRole('dialog')
      expect(within(sheet).getByRole('button', markGiven)).toBeDisabled()
      expect(h.onMarkGiven).not.toHaveBeenCalled()
    })

    it('accreditationButtonComesBeforeDescriptionAndTeams', async () => {
      const { sheet } = await openSheet({ ...marko, accreditation: 'MADE' })
      const button = within(sheet).getByRole('button', markGiven)
      expect(within(sheet).getAllByRole('button')[0]).toBe(button)
      const state = within(sheet).getByText('Акредитација је направљена, али још није дата активисти.')
      expect(state.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      const description = within(sheet).getByText('Изаберите тим у који желите да преместите активисту.')
      expect(button.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })
  })
})
