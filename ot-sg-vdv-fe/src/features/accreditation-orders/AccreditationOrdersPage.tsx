import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import { Page } from '@/app/AppShell'
import { ListState } from '@/components/patterns/list-state'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { strings } from '@/i18n/strings'
import { errorMessage } from '@/lib/api'
import type { DraftEntry } from '@/types/api'
import { useAccreditationDraft, useRemoveFromDraft } from './api'
import { AddToOrderSheet } from './AddToOrderSheet'
import { missingFaculty } from './order-text'

const s = strings.accreditationOrders

export function AccreditationOrdersPage() {
  const query = useAccreditationDraft()
  const remove = useRemoveFromDraft()
  const [pickerOpen, setPickerOpen] = useState(false)
  const drafted = useMemo(() => new Set((query.data ?? []).map((e) => e.activistId)), [query.data])

  return (
    <Page title={s.title}>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="min-h-11" onClick={() => setPickerOpen(true)}>
          {s.add}
        </Button>
        {/* The order flow (warning, clipboard, confirmation) comes in a later task. */}
        <Button className="min-h-11" disabled={drafted.size === 0}>
          {s.order}
        </Button>
      </div>

      <ListState query={query} empty={s.empty}>
        {(entries) => (
          <ul className="flex flex-col gap-3">
            {entries.map((entry) => (
              <DraftRow
                key={entry.activistId}
                entry={entry}
                onRemove={() => remove.mutate(entry.activistId, { onError: (e) => toast.error(errorMessage(e)) })}
              />
            ))}
          </ul>
        )}
      </ListState>

      <AddToOrderSheet open={pickerOpen} onOpenChange={setPickerOpen} drafted={drafted} />
    </Page>
  )
}

function DraftRow({ entry, onRemove }: { entry: DraftEntry; onRemove: () => void }) {
  const name = `${entry.firstName} ${entry.lastName}`
  const noFaculty = missingFaculty([entry]).length > 0
  return (
    <li aria-label={name}>
      <Card className="gap-3 py-4">
        <CardContent className="flex items-start gap-2 px-4 text-sm">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h3 className="text-base font-semibold break-words">{name}</h3>
            {noFaculty ? (
              <p className="text-destructive">{s.noFaculty}</p>
            ) : (
              <p className="break-words">{entry.facultyOrProfession}</p>
            )}
            <p className="text-muted-foreground">{strings.activists.types[entry.type]}</p>
          </div>
          <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={s.remove(name)} onClick={onRemove}>
            <X aria-hidden />
          </Button>
        </CardContent>
      </Card>
    </li>
  )
}
