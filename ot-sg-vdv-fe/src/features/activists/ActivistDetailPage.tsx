import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ChevronLeft } from 'lucide-react'
import { toast } from 'sonner'
import { Page } from '@/app/AppShell'
import { ConfirmDialog } from '@/components/patterns/confirm-dialog'
import { tapLink } from '@/components/patterns/links'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { strings } from '@/i18n/strings'
import { errorMessage } from '@/lib/api'
import { formatDate, formatPhone } from '@/lib/format'
import type { ActivistDetail, ParticipationView } from '@/types/api'
import { ActivistFormSheet } from './ActivistFormSheet'
import { isValidId, useActivist, useDeleteActivist } from './api'

const a = strings.activists
const DESTRUCTIVE_OUTLINE = 'border-destructive text-destructive hover:text-destructive'

export function ActivistDetailPage() {
  const id = Number(useParams().id)
  const query = useActivist(id)
  const activist = query.data

  return (
    <Page title={activist ? `${activist.firstName} ${activist.lastName}` : a.title}>
      <Link to="/aktivisti" className="-mt-2 inline-flex min-h-11 items-center gap-1 self-start text-sm text-muted-foreground">
        <ChevronLeft className="size-4" />
        {a.detail.back}
      </Link>
      {!isValidId(id) ? (
        <p role="alert" className="text-muted-foreground">
          {strings.errors.NOT_FOUND}
        </p>
      ) : activist ? (
        <Detail activist={activist} />
      ) : query.isPending ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          <Skeleton className="h-64 w-full" />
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

function Detail({ activist }: { activist: ActivistDetail }) {
  const navigate = useNavigate()
  const remove = useDeleteActivist()
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const f = a.form
  const yesNo = (on: boolean) => (on ? a.detail.yes : a.detail.no)
  const name = `${activist.firstName} ${activist.lastName}`

  const rows: [string, React.ReactNode][] = [
    [
      f.phone,
      // -my-3 cancels the 44px tap target's extra height (44 - 20px line) so the number lines up with its label.
      <a key="phone" href={`tel:${activist.phone}`} className={`${tapLink} -my-3`}>
        {formatPhone(activist.phone)}
      </a>,
    ],
    [f.email, activist.email ?? a.detail.empty],
    [f.type, a.types[activist.type]],
    [f.gender, a.genders[activist.gender]],
    [activist.type === 'STUDENT' ? f.faculty : f.profession, activist.facultyOrProfession ?? a.detail.empty],
    [f.trainingCompleted, yesNo(activist.trainingCompleted)],
    [a.accreditation.label, a.accreditation.states[activist.accreditation]],
    [f.whatsappJoined, yesNo(activist.whatsappJoined)],
    [a.detail.actionCount, String(activist.actionCount)],
  ]

  const confirmDelete = () =>
    remove.mutate(activist.id, {
      onSuccess: () => {
        toast.success(a.detail.deleted)
        setConfirming(false)
        void navigate('/aktivisti')
      },
      onError: (e) => toast.error(errorMessage(e)),
    })

  return (
    <>
      <Card className="py-4">
        <CardContent className="flex flex-col gap-4 px-4">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-[auto_1fr]">
            {rows.map(([term, value]) => (
              <div key={term} className="contents">
                <dt className="text-muted-foreground">{term}</dt>
                <dd className="-mt-2 break-words sm:mt-0">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" className="min-h-11" onClick={() => setEditing(true)}>
              {a.detail.edit}
            </Button>
            <Button variant="outline" className={`min-h-11 ${DESTRUCTIVE_OUTLINE}`} onClick={() => setConfirming(true)}>
              {a.detail.delete}
            </Button>
          </div>
        </CardContent>
      </Card>

      <History participations={activist.participations} />

      <ActivistFormSheet open={editing} onOpenChange={setEditing} activist={activist} />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={a.detail.confirmDeleteTitle}
        description={a.detail.confirmDeleteText(name)}
        confirmLabel={a.detail.delete}
        destructive
        pending={remove.isPending}
        onConfirm={confirmDelete}
      />
    </>
  )
}

function History({ participations }: { participations: ParticipationView[] }) {
  return (
    <section aria-labelledby="history-title">
      <Card className="gap-3 py-4">
        <CardHeader className="px-4">
          <CardTitle id="history-title" className="text-base font-semibold">
            {a.detail.history}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 text-sm">
          {participations.length === 0 ? (
            <p className="text-muted-foreground">{a.detail.historyEmpty}</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {participations.map((p) => (
                <li key={p.actionId} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                  <Link to={`/akcije/${p.actionId}`} className={`${tapLink} font-semibold`}>
                    {p.actionName}
                  </Link>
                  <span className="text-muted-foreground">{formatDate(p.actionDate)}</span>
                  {p.shifts.map((s) => (
                    <span key={s.shiftNumber}>
                      {p.shiftCount > 1 ? a.detail.shiftTeam(s.shiftNumber, s.teamNumber) : a.detail.team(s.teamNumber)}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
