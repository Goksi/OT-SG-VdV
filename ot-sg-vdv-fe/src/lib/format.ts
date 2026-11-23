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
