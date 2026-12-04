import { useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/patterns/confirm-dialog'
import { Button } from '@/components/ui/button'
import { AccreditationChangedError, useMarkAccreditationGiven } from '@/features/activists/api'
import { useAccreditationDraft, useAddToDraft } from '@/features/accreditation-orders/api'
import { strings } from '@/i18n/strings'
import { ApiError, errorMessage } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import type { ActivistRef, ShiftView } from '@/types/api'
import { useAssign, useCreateTeam, useDeleteTeam, useGenerateTeams, usePatchTeam, useRemoveSignup } from './api'
import { PasteImportSheet } from './PasteImportSheet'
import { SignupPickerSheet } from './SignupPickerSheet'
import { AccreditationLegend, accreditationWarning } from './team-board/accreditation-warning'
import { TeamBoard } from './team-board/TeamBoard'

const d = strings.actions.detail
const b = strings.actions.board

function personName(a: ActivistRef): string {
  return `${a.firstName} ${a.lastName}`
}

/**
 * One shift: its sign-ups as chips, plus the edit buttons while the action is ACTIVE.
 * `actions` is an extension slot next to "Додај из листе".
 */
export function ShiftPanel({
  shift,
  shiftCount,
  readOnly,
  actions,
}: {
  shift: ShiftView
  shiftCount: number
  readOnly: boolean
  actions?: ReactNode
}) {
  const remove = useRemoveSignup(shift.id)
  const [picking, setPicking] = useState(false)
  const [pasting, setPasting] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const generate = useGenerateTeams(shift.id)
  const createTeam = useCreateTeam(shift.id)
  const assign = useAssign(shift.id)
  const patchTeam = usePatchTeam()
  const deleteTeam = useDeleteTeam()
  const hasTeams = shift.teams.length > 0
  const showLegend = !readOnly && hasTeams && shift.signups.some((a) => accreditationWarning(a) !== null)
  const draft = useAccreditationDraft({ enabled: !readOnly && hasTeams })
  const drafted = new Set(draft.data?.map((e) => e.activistId) ?? [])
  const markGiven = useMarkAccreditationGiven()
  const addToDraft = useAddToDraft()
  const queryClient = useQueryClient()
  const fail = { onError: (e: unknown) => toast.error(errorMessage(e)) }

  const runGenerate = () =>
    generate.mutate(undefined, {
      onSuccess: () => setRegenerating(false),
      onError: (e) => {
        setRegenerating(false)
        toast.error(errorMessage(e))
      },
    })

  return (
    <section className="flex flex-col gap-3" aria-label={d.shiftLabel(shift.number)}>
      <h3 className="text-base font-semibold">{d.signups(shift.signups.length)}</h3>
      {shift.signups.length === 0 ? (
        <p className="text-sm text-muted-foreground">{d.noSignups}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {shift.signups.map((a) => (
            <li
              key={a.id}
              className={`inline-flex min-h-11 items-center gap-1 rounded-full border bg-white text-sm ${readOnly ? 'px-4' : 'pl-4'}`}
            >
              <span className="break-words">{personName(a) + (a.deleted ? d.deletedSuffix : '')}</span>
              {!readOnly && (
                <button
                  type="button"
                  aria-label={d.removeSignup(personName(a))}
                  disabled={remove.isPending}
                  className="flex size-11 items-center justify-center rounded-full text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                  onClick={() => remove.mutate(a.id, { onError: (e) => toast.error(errorMessage(e)) })}
                >
                  <X className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!readOnly && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="min-h-11" onClick={() => setPicking(true)}>
              {d.addFromList}
            </Button>
            <Button variant="outline" className="min-h-11" onClick={() => setPasting(true)}>
              {strings.actions.paste.button}
            </Button>
            {actions}
          </div>
          <SignupPickerSheet open={picking} onOpenChange={setPicking} shift={shift} />
          <PasteImportSheet open={pasting} onOpenChange={setPasting} shift={shift} />
        </>
      )}
      {(hasTeams || !readOnly) && (
        <>
          {showLegend && <AccreditationLegend />}
          <h3 className="text-base font-semibold">{b.title}</h3>
          {!readOnly && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="min-h-11"
                disabled={shift.signups.length === 0 || generate.isPending}
                onClick={() => (hasTeams ? setRegenerating(true) : runGenerate())}
              >
                {hasTeams ? b.regenerate : b.generate}
              </Button>
              <Button
                variant="ghost"
                className="min-h-11"
                disabled={createTeam.isPending}
                onClick={() => createTeam.mutate(undefined, fail)}
              >
                {b.addTeam}
              </Button>
            </div>
          )}
          {hasTeams && (
            <TeamBoard
              shift={shift}
              shiftCount={shiftCount}
              readOnly={readOnly}
              deleting={deleteTeam.isPending}
              onMove={(activistId, teamId) => assign.mutate({ activistId, teamId }, fail)}
              onDeleteTeam={(teamId) => deleteTeam.mutate(teamId, fail)}
              onPatchTeam={(teamId, patch) => patchTeam.mutate({ teamId, patch }, fail)}
              drafted={drafted}
              accreditationBusy={markGiven.isPending || addToDraft.isPending}
              onMarkGiven={(activistId) =>
                markGiven.mutate(activistId, {
                  onSuccess: () => toast.success(b.markedGiven),
                  onError: (e) =>
                    toast.error(e instanceof AccreditationChangedError ? b.accreditationChanged : errorMessage(e)),
                })
              }
              onAddToOrder={(activistId) =>
                addToDraft.mutate([activistId], {
                  onSuccess: () => toast.success(b.addedToOrder),
                  onError: (e) => {
                    // Ordered/changed elsewhere: refresh the board so the stale red triangle goes away.
                    if (e instanceof ApiError && e.code === 'ACCREDITATION_NOT_ORDERABLE') {
                      void queryClient.invalidateQueries({ queryKey: queryKeys.actionAll })
                    }
                    toast.error(errorMessage(e))
                  },
                })
              }
            />
          )}
          {!readOnly && (
            <ConfirmDialog
              open={regenerating}
              onOpenChange={setRegenerating}
              title={b.confirmRegenerateTitle}
              description={b.confirmRegenerateText}
              confirmLabel={b.regenerate}
              pending={generate.isPending}
              onConfirm={runGenerate}
            />
          )}
        </>
      )}
    </section>
  )
}
