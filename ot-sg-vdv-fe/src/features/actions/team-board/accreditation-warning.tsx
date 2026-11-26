import { TriangleAlert } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { strings } from '@/i18n/strings'
import type { ActivistRef } from '@/types/api'

export type AccreditationWarning = 'red' | 'yellow'

const b = strings.actions.board

const iconColor: Record<AccreditationWarning, string> = {
  red: 'text-destructive',
  yellow: 'text-amber-500',
}

/** NOT_ORDERED needs ordering (red); MADE needs to be brought along (yellow); the rest need nothing. */
export function accreditationWarning(a: Pick<ActivistRef, 'accreditation'>): AccreditationWarning | null {
  switch (a.accreditation) {
    case 'NOT_ORDERED':
      return 'red'
    case 'MADE':
      return 'yellow'
    default:
      return null
  }
}

export function AccreditationWarningIcon({ level }: { level: AccreditationWarning }) {
  const text = b.accreditationWarning[level]
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span role="img" aria-label={text} className="inline-flex">
          <TriangleAlert aria-hidden className={cn('size-4 shrink-0', iconColor[level])} />
        </span>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  )
}

/** Phone-only key: there is no hover there, so the meanings are spelled out. */
export function AccreditationLegend() {
  return (
    <ul aria-label={b.accreditationLegendLabel} className="flex flex-col gap-1 text-sm text-muted-foreground md:hidden">
      {(['red', 'yellow'] as const).map((level) => (
        <li key={level} className="flex items-center gap-2">
          <TriangleAlert aria-hidden className={cn('size-4 shrink-0', iconColor[level])} />
          {b.accreditationWarning[level]}
        </li>
      ))}
    </ul>
  )
}
