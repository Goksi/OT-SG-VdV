import type { KeyboardEvent } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { strings } from '@/i18n/strings'
import { cn } from '@/lib/utils'
import type { ActivistRef } from '@/types/api'
import { AccreditationWarningIcon, accreditationWarning } from './accreditation-warning'
import { memberDragId, memberName } from './member'

const b = strings.actions.board

/**
 * One activist on the board. The same element is the tap target (click, or Enter from the keyboard)
 * and a dnd-kit draggable (mouse drag, or Space from the keyboard), so each key does exactly one thing.
 * Touch never drags (no touch sensor), which keeps native scrolling on phones.
 */
export function MemberChip({
  member,
  readOnly,
  onOpen,
}: {
  member: ActivistRef
  readOnly: boolean
  onOpen: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: memberDragId(member.id),
    disabled: readOnly,
  })
  const warning = readOnly ? null : accreditationWarning(member)
  const content = (
    <>
      {warning && <AccreditationWarningIcon level={warning} />}
      <span className="break-words">{memberName(member)}</span>
      <span className="rounded bg-muted px-1 text-xs text-muted-foreground">{b.memberType[member.type]}</span>
      <span className="rounded bg-muted px-1 text-xs text-muted-foreground">{b.memberGender[member.gender]}</span>
    </>
  )
  const base = 'inline-flex min-h-11 items-center gap-1.5 rounded-full border bg-white px-4 text-sm'

  if (readOnly) return <span className={base}>{content}</span>

  // Space starts a keyboard drag on keydown; without this the same press would also click the button on keyup.
  const swallowSpaceClick = (e: KeyboardEvent) => {
    if (e.code === 'Space') e.preventDefault()
  }

  return (
    <button
      type="button"
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined}
      className={cn(
        base,
        'cursor-grab text-left focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
        isDragging && 'relative z-10 cursor-grabbing shadow-md',
      )}
      onKeyUp={swallowSpaceClick}
      onClick={onOpen}
    >
      {content}
    </button>
  )
}
