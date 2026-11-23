import { describe, expect, it } from 'vitest'
import { formatDate } from './format'

describe('formatDate', () => {
  it('formatsIsoDateInSerbianCyrillic', () => {
    expect(formatDate('2026-11-23')).toBe('23. новембар 2026.')
  })

  it('keepsTheCalendarDayOfPlainDates', () => {
    // A yyyy-MM-dd date is a calendar day, not midnight UTC: it must not shift in any time zone.
    expect(formatDate('2026-01-05')).toBe('5. јануар 2026.')
  })

  it('formatsTimestampsAsTheirLocalDay', () => {
    const iso = '2026-11-23T10:15:00Z'
    const expected = new Intl.DateTimeFormat('sr-Cyrl-RS', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(iso))
    expect(formatDate(iso)).toBe(expected)
  })
})
