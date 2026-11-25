import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Plus } from 'lucide-react'
import { Page } from '@/app/AppShell'
import { toggleChip } from '@/components/patterns/chips'
import { tapLink } from '@/components/patterns/links'
import { ListState } from '@/components/patterns/list-state'
import { Card, CardContent } from '@/components/ui/card'
import { strings } from '@/i18n/strings'
import { formatDate } from '@/lib/format'
import type { ActionStatus, ActionSummary } from '@/types/api'
import { ActionFormSheet } from './ActionFormSheet'
import { useActions } from './api'

const STATUSES: ActionStatus[] = ['ACTIVE', 'FINISHED']

export function ActionsPage() {
  const [params, setParams] = useSearchParams()
  const status: ActionStatus = params.get('status') === 'FINISHED' ? 'FINISHED' : 'ACTIVE'
  const [creating, setCreating] = useState(false)
  const query = useActions(status)

  const selectStatus = (next: ActionStatus) =>
    setParams(
      (p) => {
        if (next === 'ACTIVE') p.delete('status')
        else p.set('status', next)
        return p
      },
      { replace: true },
    )

  return (
    <Page title={strings.actions.title}>
      <div role="group" aria-label={strings.actions.statusLabel} className="flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            className={toggleChip(status === s)}
            onClick={() => selectStatus(s)}
          >
            {strings.actions.status[s]}
          </button>
        ))}
      </div>
      <ListState query={query} empty={strings.actions.empty[status]}>
        {(actions) => (
          <ul className="flex flex-col gap-3">
            {actions.map((a) => (
              <ActionCard key={a.id} action={a} />
            ))}
          </ul>
        )}
      </ListState>
      <div className="h-20" aria-hidden />
      <button
        type="button"
        aria-label={strings.actions.add}
        className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none md:bottom-6"
        onClick={() => setCreating(true)}
      >
        <Plus className="size-6" />
      </button>
      <ActionFormSheet open={creating} onOpenChange={setCreating} />
    </Page>
  )
}

function ActionCard({ action: a }: { action: ActionSummary }) {
  return (
    <li>
      <Card className="gap-2 py-2">
        <CardContent className="flex flex-col px-4 text-sm">
          <Link to={`/akcije/${a.id}`} className={`${tapLink} text-base font-semibold break-words`}>
            {a.name}
          </Link>
          <span>{formatDate(a.date)}</span>
          <span className="break-words text-muted-foreground">{a.location}</span>
          <div className="flex flex-wrap items-center gap-x-4 pt-1 text-muted-foreground">
            <span>{strings.actions.signupCount(a.signupCount)}</span>
            <span>{strings.actions.shiftCount(a.shiftCount)}</span>
          </div>
        </CardContent>
      </Card>
    </li>
  )
}
