import { cn } from '@/lib/utils'

const chipBase =
  'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none'

/** Filter chip: red when on (ot-sg-brand). Pair with `aria-pressed`. */
export const filterChip = (on: boolean) =>
  cn(chipBase, on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-white text-foreground')

/** View / mode toggle chip: brown when on (ot-sg-brand). Pair with `aria-pressed`. */
export const toggleChip = (on: boolean) =>
  cn(chipBase, on ? 'border-secondary bg-secondary text-secondary-foreground' : 'border-border bg-white text-foreground')
