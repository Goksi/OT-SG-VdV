import { filterChip } from '@/components/patterns/chips'
import { strings } from '@/i18n/strings'
import type { ActivistType, Gender } from '@/types/api'
import type { ActivistFilter } from './api'
import { FLAG_KEYS, type FlagKey } from './filter'

const TYPES: ActivistType[] = ['STUDENT', 'CITIZEN']
const GENDERS: Gender[] = ['MALE', 'FEMALE']

/**
 * Scrolling filter chips (red when on). Type and gender are exclusive pairs: picking one clears the other, tapping the
 * active one clears it. Flag chips filter on "true" only.
 */
export function ActivistFilters({
  filter,
  onChange,
}: {
  filter: ActivistFilter
  onChange: (key: 'type' | 'gender' | FlagKey, value: string | null) => void
}) {
  const chip = (key: 'type' | 'gender' | FlagKey, value: string, label: string, on: boolean) => (
    <button
      key={`${key}-${value}`}
      type="button"
      className={filterChip(on)}
      aria-pressed={on}
      onClick={() => onChange(key, on ? null : value)}
    >
      {label}
    </button>
  )

  return (
    <div role="group" aria-label={strings.activists.filterLabel} className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1">
      {TYPES.map((t) => chip('type', t, strings.activists.filters[t], filter.type === t))}
      {GENDERS.map((g) => chip('gender', g, strings.activists.filters[g], filter.gender === g))}
      {FLAG_KEYS.map((k) => chip(k, 'true', strings.activists.filters[k], filter[k] === true))}
    </div>
  )
}
