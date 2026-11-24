import { X } from 'lucide-react'
import { filterChip } from '@/components/patterns/chips'
import { strings } from '@/i18n/strings'
import type { ActivistFilter } from './api'
import { activeFilters, type FilterKey } from './filter'

export function ActiveFilterChips({
  filter,
  onRemove,
}: {
  filter: ActivistFilter
  onRemove: (key: FilterKey) => void
}) {
  const active = activeFilters(filter)
  if (active.length === 0) return null
  return (
    <div className="flex flex-wrap gap-2">
      {active.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          className={filterChip(true)}
          aria-label={strings.activists.filterPanel.remove(label)}
          onClick={() => onRemove(key)}
        >
          {label}
          <X className="size-4" aria-hidden />
        </button>
      ))}
    </div>
  )
}
