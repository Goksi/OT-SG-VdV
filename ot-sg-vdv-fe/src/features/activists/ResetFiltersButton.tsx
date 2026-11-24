import { Button } from '@/components/ui/button'
import { strings } from '@/i18n/strings'
import { cn } from '@/lib/utils'
import type { ActivistFilter } from './api'
import { countActiveFilters } from './filter'

/**
 * "Поништи" for the filter drawer and the desktop panel: white with a red border and red text (the brand's secondary
 * destructive look, next to the filled red "Прикажи N"), disabled while no filter is on. Built on the ghost variant
 * because the outline variant's `dark:` border would override the red. The search text is never reset here.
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
      variant="ghost"
      className={cn(
        'min-h-11 border border-destructive bg-white text-destructive hover:bg-destructive/10 hover:text-destructive',
        className,
      )}
      disabled={countActiveFilters(filter) === 0}
      onClick={onReset}
    >
      {strings.activists.filterPanel.reset}
    </Button>
  )
}
