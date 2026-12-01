import { strings } from '@/i18n/strings'
import type { DraftEntry } from '@/types/api'

export const ORDER_SEPARATOR = '='.repeat(17)

const isBlank = (value: string | null) => value === null || value.trim() === ''

/** Entries without a faculty/profession (null or whitespace only). */
export function missingFaculty(entries: DraftEntry[]): DraftEntry[] {
  return entries.filter((e) => isBlank(e.facultyOrProfession))
}

/** The text copied on "Наручи": first name only, in the given order. */
export function formatOrderText(entries: DraftEntry[]): string {
  const lines = entries.map(
    (e) => `${e.firstName}, ${(e.facultyOrProfession ?? '').trim()}, ${strings.accreditationOrders.typeInText[e.type]}`,
  )
  return [ORDER_SEPARATOR, ...lines, ORDER_SEPARATOR].join('\n')
}
