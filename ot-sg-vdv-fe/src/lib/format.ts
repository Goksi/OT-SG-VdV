import { parsePhoneNumberFromString } from 'libphonenumber-js/min'

const longDate = new Intl.DateTimeFormat('sr-Cyrl-RS', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

const longDateUtc = new Intl.DateTimeFormat('sr-Cyrl-RS', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const PLAIN_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

/**
 * Long Serbian Cyrillic date, e.g. "23. новембар 2026.". A `yyyy-MM-dd` value is a calendar day and is
 * shown as-is in every time zone; a full ISO timestamp is shown as its local day.
 */
export function formatDate(iso: string): string {
  const plain = PLAIN_DATE.exec(iso)
  if (plain) {
    const [, year, month, day] = plain
    return longDateUtc.format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))))
  }
  return longDate.format(new Date(iso))
}

/**
 * Display form of an E.164 phone: Serbian numbers nationally in 3-3-rest groups ("064 123 4567", "011 323 4567"),
 * foreign numbers internationally ("+387 61 123 456"). Anything unparsable is shown as stored.
 */
export function formatPhone(e164: string): string {
  if (/^\+381\d{6,}$/.test(e164)) {
    const national = `0${e164.slice(4)}`
    return `${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}`
  }
  const parsed = parsePhoneNumberFromString(e164)
  return parsed ? parsed.formatInternational() : e164
}
