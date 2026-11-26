import { strings } from '../../i18n/strings'
import type { ActivistFilter } from './api'
import { isAccreditation } from './accreditation'

export const FLAG_KEYS = ['trainingCompleted', 'whatsappJoined'] as const
export type FlagKey = (typeof FLAG_KEYS)[number]
export type FilterKey = 'type' | 'gender' | 'accreditation' | FlagKey

/** Every filter key, in display order (controls, chips, count). */
export const FILTER_KEYS: readonly FilterKey[] = ['type', 'gender', 'trainingCompleted', 'accreditation', 'whatsappJoined']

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
  const accreditation = params.get('accreditation')
  if (isAccreditation(accreditation)) filter.accreditation = accreditation
  return filter
}

/** The filters currently applied (search excluded), in a fixed display order. */
export function activeFilters(filter: ActivistFilter): { key: FilterKey; label: string }[] {
  const panel = strings.activists.filterPanel
  const active: { key: FilterKey; label: string }[] = []
  for (const key of FILTER_KEYS) {
    if (key === 'type') {
      if (filter.type) active.push({ key, label: strings.activists.types[filter.type] })
    } else if (key === 'gender') {
      if (filter.gender) active.push({ key, label: strings.activists.genders[filter.gender] })
    } else if (key === 'accreditation') {
      if (filter.accreditation) active.push({ key, label: strings.activists.accreditation.chip(filter.accreditation) })
    } else {
      const value = filter[key]
      if (value !== undefined) active.push({ key, label: panel.flagValue(panel.flags[key], value) })
    }
  }
  return active
}

export function countActiveFilters(filter: ActivistFilter): number {
  return activeFilters(filter).length
}
