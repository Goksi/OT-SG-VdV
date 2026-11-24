import { Button } from '@/components/ui/button'
import { strings } from '@/i18n/strings'
import { cn } from '@/lib/utils'
import type { ActivistFilter } from './api'
import { countActiveFilters } from './filter'

/**
 * "Поништи" for the filter drawer and the desktop panel: a filled brand-red button (same look as "Прикажи N"),
 * disabled while no filter is on. The search text is not a filter and is never reset here.
 */
export function ResetFiltersButton({
  filter,
  onReset,
  className,
}: {
  filter: ActivistFilter
  onReset: () => void
  className?: string
}) {
  return (
    <Button
      type="button"
      className={cn('min-h-11 bg-primary text-primary-foreground', className)}
      disabled={countActiveFilters(filter) === 0}
      onClick={onReset}
    >
      {strings.activists.filterPanel.reset}
    </Button>
  )
}
