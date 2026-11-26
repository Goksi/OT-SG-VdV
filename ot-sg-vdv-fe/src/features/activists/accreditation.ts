import type { Accreditation } from '@/types/api'

export const ACCREDITATIONS: readonly Accreditation[] = ['NOT_ORDERED', 'ORDERED', 'MADE', 'GIVEN']

export function isAccreditation(value: string | null): value is Accreditation {
  return value !== null && (ACCREDITATIONS as readonly string[]).includes(value)
}
