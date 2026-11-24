import { FormSheet } from '@/components/patterns/form-sheet'
import { Button } from '@/components/ui/button'
import { strings } from '@/i18n/strings'
import { ActivistFilterControls } from './ActivistFilterControls'
import type { ActivistFilter } from './api'
import type { FilterKey } from './filter'

export function ActivistFilterSheet({
  open,
  onOpenChange,
  filter,
  onChange,
  onReset,
  total,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  filter: ActivistFilter
  onChange: (key: FilterKey, value: string | null) => void
  onReset: () => void
  total: number | undefined
}) {
  const t = strings.activists.filterPanel
  return (
    <FormSheet open={open} onOpenChange={onOpenChange} title={t.title} description={t.description}>
      <div className="overflow-y-auto px-4">
        <ActivistFilterControls filter={filter} onChange={onChange} />
      </div>
      <div className="mt-auto flex gap-3 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <Button type="button" variant="ghost" className="min-h-11" onClick={onReset}>
          {t.reset}
        </Button>
        <Button
          type="button"
          className="min-h-11 flex-1 bg-primary text-primary-foreground"
          onClick={() => onOpenChange(false)}
        >
          {t.show(total)}
        </Button>
      </div>
    </FormSheet>
  )
}
