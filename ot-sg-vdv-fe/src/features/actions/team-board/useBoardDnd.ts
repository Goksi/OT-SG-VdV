import {
  KeyboardSensor,
  MouseSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type ScreenReaderInstructions,
} from '@dnd-kit/core'
import { strings } from '@/i18n/strings'
import type { ShiftView } from '@/types/api'
import { memberDragId } from './member'

const t = strings.actions.board.dnd

export const UNASSIGNED_ID = 'unassigned'
export const teamDropId = (teamId: number) => `team-${teamId}`

/** Where the member currently is: a team id, or `null` for the unassigned column. */
export function currentTeamId(shift: ShiftView, activistId: number): number | null {
  return shift.teams.find((team) => team.members.some((m) => m.id === activistId))?.id ?? null
}

/**
 * Drag-and-drop wiring. Mouse (after 6 px) and keyboard only: touch never drags, phones use the move sheet.
 * Keyboard drag starts with Space only, so Enter stays free for opening the move sheet.
 */
export function useBoardDnd({
  shift,
  labelOf,
  onMove,
}: {
  shift: ShiftView
  /** Display name of a team. */
  labelOf: (teamNumber: number) => string
  onMove: (activistId: number, teamId: number | null) => void
}) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  )

  const nameOf = (id: unknown) => {
    const m = shift.signups.find((s) => memberDragId(s.id) === id)
    return m ? `${m.firstName} ${m.lastName}` : ''
  }
  const targetOf = (id: unknown) => {
    if (id === UNASSIGNED_ID) return strings.actions.board.unassigned
    const team = shift.teams.find((x) => teamDropId(x.id) === id)
    return team ? labelOf(team.number) : ''
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => t.start(nameOf(active.id)),
    onDragOver: ({ active, over }) => (over ? t.over(nameOf(active.id), targetOf(over.id)) : undefined),
    onDragEnd: ({ active, over }) =>
      over ? t.drop(nameOf(active.id), targetOf(over.id)) : t.cancel(nameOf(active.id)),
    onDragCancel: ({ active }) => t.cancel(nameOf(active.id)),
  }
  const screenReaderInstructions: ScreenReaderInstructions = { draggable: t.instructions }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over) return
    const member = shift.signups.find((s) => memberDragId(s.id) === active.id)
    if (!member) return
    const target =
      over.id === UNASSIGNED_ID ? null : (shift.teams.find((x) => teamDropId(x.id) === over.id)?.id ?? undefined)
    if (target === undefined || target === currentTeamId(shift, member.id)) return
    onMove(member.id, target)
  }

  return { sensors, announcements, screenReaderInstructions, onDragEnd }
}
