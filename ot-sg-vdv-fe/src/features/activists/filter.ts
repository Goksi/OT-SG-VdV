import type { ActivistFilter } from './api'

export const FLAG_KEYS = ['trainingCompleted', 'accreditationMade', 'accreditationGiven', 'whatsappJoined'] as const
export type FlagKey = (typeof FLAG_KEYS)[number]

/** Reads the list filter from URL search params; unknown values are ignored. */
export function filterFromParams(params: URLSearchParams): ActivistFilter {
  const filter: ActivistFilter = {}
  const q = params.get('q')?.trim()
  if (q) filter.q = q
  const type = params.get('type')
  if (type === 'STUDENT' || type === 'CITIZEN') filter.type = type
  const gender = params.get('gender')
  if (gender === 'MALE' || gender === 'FEMALE') filter.gender = gender
  for (const key of FLAG_KEYS) {
    if (params.get(key) === 'true') filter[key] = true
  }
  return filter
}
