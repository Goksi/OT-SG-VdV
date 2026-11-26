import { activeFilters, countActiveFilters, filterFromParams } from './filter'

describe('activist filter model', () => {
  it('parsesTrueAndFalseFlags', () => {
    const f = filterFromParams(new URLSearchParams('?trainingCompleted=false&whatsappJoined=true'))
    expect(f).toEqual({ trainingCompleted: false, whatsappJoined: true })
  })

  it('ignoresUnknownValues', () => {
    expect(filterFromParams(new URLSearchParams('?trainingCompleted=maybe&type=x&gender='))).toEqual({})
  })

  it('keepsSearchAndExclusiveChoices', () => {
    const f = filterFromParams(new URLSearchParams('?q=%20мар%20&type=CITIZEN&gender=FEMALE'))
    expect(f).toEqual({ q: 'мар', type: 'CITIZEN', gender: 'FEMALE' })
  })

  it('parsesAccreditationState', () => {
    expect(filterFromParams(new URLSearchParams('?accreditation=ORDERED'))).toEqual({ accreditation: 'ORDERED' })
  })

  it('ignoresUnknownAccreditation', () => {
    expect(filterFromParams(new URLSearchParams('?accreditation=FOO'))).toEqual({})
  })

  it('ignoresLegacyAccreditationParams', () => {
    expect(filterFromParams(new URLSearchParams('?accreditationMade=true&accreditationGiven=false'))).toEqual({})
  })

  it('activeFiltersInFixedOrderWithLabels', () => {
    const filter = {
      whatsappJoined: true,
      accreditation: 'GIVEN',
      type: 'STUDENT',
      trainingCompleted: false,
      q: 'x',
    } as const
    expect(activeFilters(filter)).toEqual([
      { key: 'type', label: 'Студент' },
      { key: 'trainingCompleted', label: 'Прошао обуку: Не' },
      { key: 'accreditation', label: 'Акредитација: Код активисте' },
      { key: 'whatsappJoined', label: 'WA заједница: Да' },
    ])
    expect(countActiveFilters(filter)).toBe(4)
  })
})
