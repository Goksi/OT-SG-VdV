import { useDroppable } from '@dnd-kit/core'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { strings } from '@/i18n/strings'
import { cn } from '@/lib/utils'
import type { ActivistRef, TeamView } from '@/types/api'
import type { TeamPatch } from '../api'
import { MemberChip } from './MemberChip'

const b = strings.actions.board

/** A drop target listing members: a team (with its checkboxes) or, without `team`, the unassigned column. */
export function TeamCard({
  droppableId,
  label,
  members,
  team,
  readOnly,
  deleting = false,
  onOpenMember,
  onDelete,
  onPatch,
}: {
  droppableId: string
  label: string
  members: ActivistRef[]
  team?: TeamView
  readOnly: boolean
  deleting?: boolean
  onOpenMember: (member: ActivistRef) => void
  onDelete?: () => void
  onPatch?: (patch: TeamPatch) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: droppableId, disabled: readOnly })
  const empty = members.length === 0

  return (
    <Card ref={setNodeRef} role="region" aria-label={label} className={cn('py-3', isOver && 'ring-2 ring-primary')}>
      <CardContent className="flex flex-col gap-3 px-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-semibold">{label}</h4>
          {team && empty && !readOnly && (
            <Button
              variant="ghost"
              size="icon"
              className="size-11 text-destructive hover:text-destructive"
              aria-label={b.deleteTeam}
              disabled={deleting}
              onClick={onDelete}
            >
              <Trash2 className="size-4" />
            </Button>
          )}
        </div>
        {empty ? (
          <p className="text-sm text-muted-foreground">{team ? b.emptyTeam : b.noUnassigned}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {members.map((m) => (
              <li key={m.id}>
                <MemberChip member={m} readOnly={readOnly} onOpen={() => onOpenMember(m)} />
              </li>
            ))}
          </ul>
        )}
        {team && (
          <div className="flex flex-col">
            {(
              [
                ['materialGiven', b.materialGiven],
                ['buildingTagGiven', b.buildingTagGiven],
              ] as const
            ).map(([key, text]) => (
              <div key={key} className="flex min-h-11 items-center gap-2">
                <Checkbox
                  id={`team-${team.id}-${key}`}
                  checked={team[key]}
                  disabled={readOnly}
                  onCheckedChange={(v) => onPatch?.({ [key]: v === true })}
                />
                <Label htmlFor={`team-${team.id}-${key}`} className="min-h-11 flex-1">
                  {text}
                </Label>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
