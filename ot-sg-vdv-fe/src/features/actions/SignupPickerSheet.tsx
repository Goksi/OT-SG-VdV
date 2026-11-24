import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { FormSheet } from '@/components/patterns/form-sheet'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useActivists } from '@/features/activists/api'
import { strings } from '@/i18n/strings'
import { errorMessage } from '@/lib/api'
import { formatPhone } from '@/lib/format'
import type { ShiftView } from '@/types/api'
import { useAddSignups } from './api'

const p = strings.actions.picker
const SEARCH_DEBOUNCE_MS = 300

export function SignupPickerSheet({
  open,
  onOpenChange,
  shift,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  shift: ShiftView
}) {
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set())
  const query = useActivists(q ? { q } : {})
  const add = useAddSignups(shift.id)
  const signedUp = useMemo(() => new Set(shift.signups.map((a) => a.id)), [shift.signups])
  const items = query.data?.pages.flatMap((page) => page.items)

  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [search])

  const toggle = (id: number, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  // Dismissing without adding starts clean next time.
  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setSelected(new Set())
      setSearch('')
      setQ('')
    }
    onOpenChange(next)
  }

  const submit = () =>
    add.mutate([...selected], {
      onSuccess: () => {
        handleOpenChange(false)
      },
      onError: (e) => toast.error(errorMessage(e)),
    })

  return (
    <FormSheet open={open} onOpenChange={handleOpenChange} title={p.title} description={p.description}>
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-4">
        <Input
          type="search"
          aria-label={p.searchLabel}
          placeholder={p.searchPlaceholder}
          className="min-h-11"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="min-h-0 flex-1 overflow-y-auto">
          {items === undefined ? (
            query.isError && (
              <p role="alert" className="text-muted-foreground">
                {strings.common.loadError}
              </p>
            )
          ) : items.length === 0 ? (
            <p className="text-muted-foreground">{p.empty}</p>
          ) : (
            <ul className="flex flex-col">
              {items.map((a) => {
                const already = signedUp.has(a.id)
                const id = `signup-${shift.id}-${a.id}`
                return (
                  <li key={a.id} className="flex min-h-11 items-center gap-3 border-b py-1">
                    <Checkbox
                      id={id}
                      disabled={already}
                      checked={already || selected.has(a.id)}
                      onCheckedChange={(on) => toggle(a.id, on === true)}
                    />
                    <Label htmlFor={id} className="min-h-11 flex-1 flex-wrap gap-x-2 break-words">
                      <span>{`${a.firstName} ${a.lastName}`}</span>
                      <span className="text-muted-foreground">{formatPhone(a.phone)}</span>
                      {already && <span className="text-muted-foreground">{p.alreadySignedUp}</span>}
                    </Label>
                  </li>
                )
              })}
            </ul>
          )}
          {query.hasNextPage && (
            <Button
              variant="outline"
              className="mt-3 min-h-11"
              disabled={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              {p.loadMore}
            </Button>
          )}
        </div>
      </div>
      <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <Button className="min-h-11 w-full" disabled={selected.size === 0 || add.isPending} onClick={submit}>
          {p.addSelected(selected.size)}
        </Button>
      </div>
    </FormSheet>
  )
}
