import type { DraftEntry } from '@/types/api'
import { formatOrderText, missingFaculty } from './order-text'

const entry = (over: Partial<DraftEntry>): DraftEntry => ({
  activistId: 1,
  firstName: 'Ана',
  lastName: 'Бабић',
  facultyOrProfession: 'ФОН',
  type: 'STUDENT',
  ...over,
})

describe('order text', () => {
  it('formatsExactText', () =>
    expect(
      formatOrderText([
        entry({}),
        entry({ activistId: 2, firstName: 'Жарко', lastName: 'Ћирић', facultyOrProfession: ' лекар ', type: 'CITIZEN' }),
      ]),
    ).toBe('=================\nАна, ФОН, студент\nЖарко, лекар, грађанин\n================='))

  it('omitsLastName', () => expect(formatOrderText([entry({})])).not.toContain('Бабић'))

  it('missingFacultyTreatsNullAndBlankAsMissing', () => {
    const entries = [entry({ activistId: 1, facultyOrProfession: null }), entry({ activistId: 2, facultyOrProfession: '   ' }), entry({ activistId: 3 })]
    expect(missingFaculty(entries).map((e) => e.activistId)).toEqual([1, 2])
  })
})
