import type { ActionDetail, ActivistRef, ShiftView, TeamView } from '@/types/api'
import { formatTeamsForCopy } from './copy-teams'

const S = '-'.repeat(25)

let nextId = 1
function person(firstName: string, lastName: string, deleted = false): ActivistRef {
  return {
    id: nextId++,
    firstName,
    lastName,
    phone: '+381641234567',
    type: 'STUDENT',
    gender: 'MALE',
    deleted,
    accreditation: 'GIVEN',
  }
}

function team(number: number, members: ActivistRef[]): TeamView {
  return { id: number, number, materialGiven: false, buildingTagGiven: false, members }
}
const emptyTeam = (number: number) => team(number, [])

function shift(number: number, teams: TeamView[]): ShiftView {
  return { id: number, number, signups: [], teams }
}

function actionWith(shifts: { number?: number; teams: TeamView[] }[]): ActionDetail {
  return {
    id: 1,
    name: 'Акција',
    date: '2026-12-05',
    location: 'Београд',
    status: 'ACTIVE',
    finishedAt: null,
    shifts: shifts.map((s, i) => shift(s.number ?? i + 1, s.teams)),
  } as ActionDetail
}

const petar = () => person('Петар', 'Петровић')
const ana = () => person('Ана', 'Анић')
const marko = () => person('Марко', 'Марковић')
const jovana = () => person('Јована', 'Јовић')

describe('formatTeamsForCopy', () => {
  it('formatsOneShiftAction', () => {
    const a = actionWith([{ teams: [team(1, [petar(), ana()]), team(2, [marko()])] }])
    expect(formatTeamsForCopy(a)).toBe(
      [S, 'Тим 1:', 'Петар Петровић', 'Ана Анић', S, 'Тим 2:', 'Марко Марковић', S].join('\n'),
    )
  })

  it('formatsTwoShiftAction', () => {
    const a = actionWith([
      { teams: [team(1, [petar(), ana()]), team(2, [marko()])] },
      { teams: [team(1, [jovana()])] },
    ])
    expect(formatTeamsForCopy(a)).toBe(
      [
        '===== Смена 1 =====', S, 'Тим 1:', 'Петар Петровић', 'Ана Анић', S, 'Тим 2:', 'Марко Марковић', S,
        '',
        '===== Смена 2 =====', S, 'Тим 1:', 'Јована Јовић', S,
      ].join('\n'),
    )
  })

  it('skipsEmptyTeamsAndKeepsNumbers', () => {
    const a = actionWith([{ teams: [team(1, [petar()]), emptyTeam(2), team(3, [marko()])] }])
    expect(formatTeamsForCopy(a)).toBe(
      [S, 'Тим 1:', 'Петар Петровић', S, 'Тим 3:', 'Марко Марковић', S].join('\n'),
    )
  })

  it('skipsShiftWithoutMembers', () => {
    const a = actionWith([{ teams: [emptyTeam(1)] }, { teams: [team(1, [jovana()])] }])
    expect(formatTeamsForCopy(a)).toBe(['===== Смена 2 =====', S, 'Тим 1:', 'Јована Јовић', S].join('\n'))
  })

  it('ordersTeamsByNumber', () => {
    const a = actionWith([{ teams: [team(2, [marko()]), team(1, [petar()])] }])
    expect(formatTeamsForCopy(a)).toBe(
      [S, 'Тим 1:', 'Петар Петровић', S, 'Тим 2:', 'Марко Марковић', S].join('\n'),
    )
  })

  it('printsDeletedMemberWithoutSuffix', () => {
    const a = actionWith([{ teams: [team(1, [person('Петар', 'Петровић', true)])] }])
    expect(formatTeamsForCopy(a)).toBe([S, 'Тим 1:', 'Петар Петровић', S].join('\n'))
  })

  it('returnsEmptyStringWhenNoMembers', () => {
    expect(formatTeamsForCopy(actionWith([{ teams: [] }]))).toBe('')
    expect(formatTeamsForCopy(actionWith([{ teams: [emptyTeam(1)] }]))).toBe('')
  })
})
