import { describe, expect, it } from 'vitest'
import { formatDate, formatDateTime, formatPhone } from './format'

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

describe('formatPhone', () => {
  it('showsSerbianMobileNationally', () => {
    expect(formatPhone('+381641234567')).toBe('064 123 4567')
    expect(formatPhone('+38164123456')).toBe('064 123 456')
  })

  it('showsSerbianLandlineNationally', () => {
    expect(formatPhone('+381113234567')).toBe('011 323 4567')
  })

  it('showsForeignInternationally', () => {
    expect(formatPhone('+38761123456')).toBe('+387 61 123 456')
  })

  it('leavesUnparsableValueAlone', () => {
    expect(formatPhone('abc')).toBe('abc')
  })
})

describe('formatDateTime', () => {
  it('showsBelgradeWinterTime', () => {
    expect(formatDateTime('2026-11-30T13:35:00Z')).toBe('30. новембар 2026. 14:35')
  })

  it('showsBelgradeSummerTime', () => {
    expect(formatDateTime('2026-07-01T12:05:00Z')).toBe('1. јул 2026. 14:05')
  })

  it('rollsOverMidnightInBelgrade', () => {
    expect(formatDateTime('2026-11-30T23:30:00Z')).toBe('1. децембар 2026. 00:30')
  })
})
