import { useState } from 'react'
import { DndContext } from '@dnd-kit/core'
import { strings } from '@/i18n/strings'
import type { ActivistRef, ShiftView } from '@/types/api'
import type { TeamPatch } from '../api'
import { teamLabel } from '../team-label'
import { accreditationWarning } from './accreditation-warning'
import { memberName } from './member'
import { MoveSheet, type AccreditationAction } from './MoveSheet'
import { TeamCard } from './TeamCard'
import { currentTeamId, teamDropId, UNASSIGNED_ID, useBoardDnd } from './useBoardDnd'

const b = strings.actions.board

/**
 * Presentational team board: the unassigned column plus one card per team. The caller owns the mutations
 * (and the "+ Нови тим" button, which lives with the other shift buttons).
 */
export function TeamBoard({
  shift,
  shiftCount,
  readOnly,
  deleting = false,
  onMove,
  onDeleteTeam,
  onPatchTeam,
  drafted,
  accreditationBusy,
  onMarkGiven,
  onAddToOrder,
}: {
  shift: ShiftView
  shiftCount: number
  readOnly: boolean
  deleting?: boolean
  onMove: (activistId: number, teamId: number | null) => void
  onDeleteTeam: (teamId: number) => void
  onPatchTeam: (teamId: number, patch: TeamPatch) => void
  drafted: ReadonlySet<number>
  accreditationBusy: boolean
  onMarkGiven: (activistId: number) => void
  onAddToOrder: (activistId: number) => void
}) {
  // `moving` outlives `open` so the sheet keeps its content while it animates out.
  const [moving, setMoving] = useState<ActivistRef | null>(null)
  const [open, setOpen] = useState(false)
  const openFor = (member: ActivistRef) => {
    setMoving(member)
    setOpen(true)
  }
  const labelOf = (teamNumber: number) => teamLabel(shiftCount, shift.number, teamNumber)
  const dnd = useBoardDnd({ shift, labelOf, onMove })

  const assigned = new Set(shift.teams.flatMap((t) => t.members.map((m) => m.id)))
  const unassigned = shift.signups.filter((s) => !assigned.has(s.id))

  const from = moving ? currentTeamId(shift, moving.id) : null
  const targets = [
    ...shift.teams
      .filter((t) => t.id !== from)
      .map((t) => ({ teamId: t.id as number | null, label: labelOf(t.number) })),
    ...(from === null ? [] : [{ teamId: null, label: b.unassigned }]),
  ]

  const warning = moving && !moving.deleted ? accreditationWarning(moving) : null
  let accreditationAction: AccreditationAction | undefined
  if (moving && warning === 'yellow') {
    accreditationAction = {
      text: b.accreditationState.yellow,
      label: b.markGiven,
      disabled: accreditationBusy,
      onClick: () => {
        onMarkGiven(moving.id)
        setOpen(false)
      },
    }
  } else if (moving && warning === 'red') {
    accreditationAction = drafted.has(moving.id)
      ? {
          text: b.accreditationState.redDrafted,
          label: strings.accreditationOrders.alreadyOnList,
          disabled: true,
          onClick: () => {},
        }
      : {
          text: b.accreditationState.red,
          label: b.addToOrder,
          disabled: accreditationBusy,
          onClick: () => {
            onAddToOrder(moving.id)
            setOpen(false)
          },
        }
  }

  return (
    <>
      <DndContext
        sensors={dnd.sensors}
        accessibility={{ announcements: dnd.announcements, screenReaderInstructions: dnd.screenReaderInstructions }}
        onDragEnd={dnd.onDragEnd}
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          <TeamCard
            droppableId={UNASSIGNED_ID}
            label={b.unassigned}
            members={unassigned}
            readOnly={readOnly}
            onOpenMember={openFor}
          />
          {shift.teams.map((t) => (
            <TeamCard
              key={t.id}
              droppableId={teamDropId(t.id)}
              label={labelOf(t.number)}
              members={t.members}
              team={t}
              readOnly={readOnly}
              deleting={deleting}
              onOpenMember={openFor}
              onDelete={() => onDeleteTeam(t.id)}
              onPatch={(patch) => onPatchTeam(t.id, patch)}
            />
          ))}
        </div>
      </DndContext>
      {!readOnly && (
        <MoveSheet
          open={open}
          onOpenChange={setOpen}
          title={moving ? memberName(moving) : ''}
          targets={targets}
          accreditationAction={accreditationAction}
          onChoose={(teamId) => {
            if (moving) onMove(moving.id, teamId)
            setOpen(false)
          }}
        />
      )}
    </>
  )
}
