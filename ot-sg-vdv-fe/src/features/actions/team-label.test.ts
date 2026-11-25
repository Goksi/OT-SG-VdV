import { teamLabel } from './team-label'

describe('teamLabel', () => {
  it('omits the shift for a one-shift action', () => {
    expect(teamLabel(1, 1, 2)).toBe('Тим 2')
  })

  it('names the shift for a two-shift action', () => {
    expect(teamLabel(2, 1, 2)).toBe('Смена 1 · Тим 2')
    expect(teamLabel(2, 2, 3)).toBe('Смена 2 · Тим 3')
  })
})
