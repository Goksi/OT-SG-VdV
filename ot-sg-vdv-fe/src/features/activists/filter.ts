import { strings } from '../../i18n/strings'
import type { ActivistFilter } from './api'

export const FLAG_KEYS = ['trainingCompleted', 'accreditationMade', 'accreditationGiven', 'whatsappJoined'] as const
export type FlagKey = (typeof FLAG_KEYS)[number]
export type FilterKey = 'type' | 'gender' | FlagKey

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
    const value = params.get(key)
    if (value === 'true') filter[key] = true
    else if (value === 'false') filter[key] = false
  }
  return filter
}

/** The filters currently applied (search excluded), in a fixed display order. */
export function activeFilters(filter: ActivistFilter): { key: FilterKey; label: string }[] {
  const panel = strings.activists.filterPanel
  const active: { key: FilterKey; label: string }[] = []
  if (filter.type) active.push({ key: 'type', label: strings.activists.types[filter.type] })
  if (filter.gender) active.push({ key: 'gender', label: strings.activists.genders[filter.gender] })
  for (const key of FLAG_KEYS) {
    const value = filter[key]
    if (value !== undefined) active.push({ key, label: panel.flagValue(panel.flags[key], value) })
  }
  return active
}

export function countActiveFilters(filter: ActivistFilter): number {
  return activeFilters(filter).length
}
