import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ChevronLeft } from 'lucide-react'
import { toast } from 'sonner'
import { Page } from '@/app/AppShell'
import { ConfirmDialog } from '@/components/patterns/confirm-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { isValidId } from '@/features/activists/api'
import { strings } from '@/i18n/strings'
import { ApiError, errorMessage } from '@/lib/api'
import { formatDate } from '@/lib/format'
import type { ActionDetail } from '@/types/api'
import { ActionFormSheet } from './ActionFormSheet'
import { formatTeamsForCopy } from './copy-teams'
import { useAction, useDeleteAction, useFinishAction } from './api'
import { ShiftPanel } from './ShiftPanel'

const d = strings.actions.detail
const DESTRUCTIVE_GHOST = 'text-destructive hover:text-destructive'

export function ActionDetailPage() {
  const id = Number(useParams().id)
  const query = useAction(id)
  const action = query.data
  const notFound = !isValidId(id) || (query.error instanceof ApiError && query.error.status === 404)

  return (
    <Page title={action?.name ?? strings.actions.title} wide>
      <Link to="/akcije" className="-mt-2 inline-flex min-h-11 items-center gap-1 self-start text-sm text-muted-foreground">
        <ChevronLeft className="size-4" />
        {d.back}
      </Link>
      {action ? (
        <Detail action={action} />
      ) : notFound ? (
        <p role="alert" className="text-muted-foreground">
          {d.notFound}
        </p>
      ) : query.isPending ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p role="alert" className="text-muted-foreground">
            {errorMessage(query.error)}
          </p>
          <Button variant="outline" className="min-h-11 self-start" onClick={() => void query.refetch()}>
            {strings.common.retry}
          </Button>
        </div>
      )}
    </Page>
  )
}

function Detail({ action }: { action: ActionDetail }) {
  const navigate = useNavigate()
  const finish = useFinishAction()
  const remove = useDeleteAction()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const active = action.status === 'ACTIVE'
  const teamsText = formatTeamsForCopy(action)

  const copyTeams = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
      await navigator.clipboard.writeText(teamsText)
      toast.success(d.copyTeamsDone)
    } catch {
      toast.error(d.copyTeamsFailed)
    }
  }

  const confirmFinish = () =>
    finish.mutate(action.id, {
      onSuccess: () => setFinishing(false),
      onError: (e) => {
        setFinishing(false)
        if (e instanceof ApiError && e.code === 'ACTION_FINISHED') {
          toast.error(d.alreadyFinished)
        } else {
          toast.error(errorMessage(e))
        }
      },
    })

  const confirmDelete = () =>
    remove.mutate(action.id, {
      onSuccess: () => {
        toast.success(d.deleted)
        setDeleting(false)
        void navigate('/akcije')
      },
      onError: (e) => toast.error(errorMessage(e)),
    })

  return (
    <>
      <Card className="py-4">
        <CardContent className="flex flex-col gap-3 px-4 sm:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-3 sm:justify-between">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge variant={active ? 'default' : 'outline'}>{d.statusBadge[action.status]}</Badge>
              <span>{formatDate(action.date)}</span>
              <span className="break-words text-muted-foreground">{action.location}</span>
            </div>
            {active ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button variant="ghost" className="min-h-11" onClick={() => setEditing(true)}>
                  {d.edit}
                </Button>
                <Button variant="ghost" className={`min-h-11 ${DESTRUCTIVE_GHOST}`} onClick={() => setDeleting(true)}>
                  {d.delete}
                </Button>
              </div>
            ) : (
              <p className="text-sm font-medium">{d.finishedBanner(formatDate(action.finishedAt ?? action.date))}</p>
            )}
          </div>
          {active && (
            <div className="flex flex-col gap-2">
              <Button variant="outline" className="min-h-11" disabled={teamsText === ''} onClick={() => void copyTeams()}>
                {d.copyTeams}
              </Button>
              <Button className="min-h-11" onClick={() => setFinishing(true)}>
                {d.finish}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {action.shifts.length > 1 ? (
        <Tabs defaultValue={String(action.shifts[0]?.number)}>
          <TabsList className="h-auto w-full sm:w-fit" aria-label={d.shiftsLabel}>
            {action.shifts.map((s) => (
              <TabsTrigger key={s.id} value={String(s.number)} className="min-h-11 px-4">
                {d.shiftLabel(s.number)}
              </TabsTrigger>
            ))}
          </TabsList>
          {action.shifts.map((s) => (
            <TabsContent key={s.id} value={String(s.number)} className="pt-2">
              <ShiftPanel shift={s} shiftCount={action.shifts.length} readOnly={!active} />
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        action.shifts.map((s) => <ShiftPanel key={s.id} shift={s} shiftCount={action.shifts.length} readOnly={!active} />)
      )}

      {active && (
        <>
          <ActionFormSheet open={editing} onOpenChange={setEditing} action={action} />
          <ConfirmDialog
            open={deleting}
            onOpenChange={setDeleting}
            title={d.confirmDeleteTitle}
            description={d.confirmDeleteText(action.name)}
            confirmLabel={d.delete}
            destructive
            pending={remove.isPending}
            onConfirm={confirmDelete}
          />
          <ConfirmDialog
            open={finishing}
            onOpenChange={setFinishing}
            title={d.confirmFinishTitle}
            description={d.confirmFinishText}
            confirmLabel={d.finish}
            pending={finish.isPending}
            onConfirm={confirmFinish}
          />
        </>
      )}
    </>
  )
}
