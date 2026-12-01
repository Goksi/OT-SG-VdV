import { useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import { Page } from '@/app/AppShell'
import { ConfirmDialog } from '@/components/patterns/confirm-dialog'
import { ListState } from '@/components/patterns/list-state'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { strings } from '@/i18n/strings'
import { errorMessage } from '@/lib/api'
import type { DraftEntry } from '@/types/api'
import { useAccreditationDraft, useOrderAccreditations, useRemoveFromDraft } from './api'
import { AddToOrderSheet } from './AddToOrderSheet'
import { formatOrderText, missingFaculty } from './order-text'

const s = strings.accreditationOrders

/** Rejects the clipboard text promise when the order is blocked (the UI for that case is already shown). */
class BlockedOrder extends Error {}

export function AccreditationOrdersPage() {
  const query = useAccreditationDraft()
  const remove = useRemoveFromDraft()
  const order = useOrderAccreditations()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [missing, setMissing] = useState<string[] | null>(null)
  // Ids from the exact snapshot that was copied; `Послато` orders these, not whatever the cache holds later.
  const [copiedIds, setCopiedIds] = useState<number[] | null>(null)
  const drafted = useMemo(() => new Set((query.data ?? []).map((e) => e.activistId)), [query.data])

  const [fallback, setFallback] = useState<{ text: string; ids: number[] } | null>(null)

  const [starting, setStarting] = useState(false)
  const startingRef = useRef(false)

  const startOrder = async () => {
    if (startingRef.current) return
    startingRef.current = true
    setStarting(true)
    try {
      await runOrderFlow()
    } finally {
      startingRef.current = false
      setStarting(false)
    }
  }

  /** Refetches the draft and shows the UI for the blocking cases. Resolves to the fresh draft, or null when blocked. */
  const loadSnapshot = async (): Promise<DraftEntry[] | null> => {
    const { data, error } = await query.refetch()
    if (error || !data) {
      toast.error(strings.common.loadError)
      return null
    }
    if (data.length === 0) {
      toast.error(s.empty)
      return null
    }
    const noFaculty = missingFaculty(data)
    if (noFaculty.length > 0) {
      setMissing(noFaculty.map((e) => `${e.firstName} ${e.lastName}`))
      return null
    }
    return data
  }

  // Must run synchronously inside the click: WebKit only allows a clipboard write in the user gesture, so on
  // browsers with ClipboardItem the write starts before the refetch and is fed the text through a promise.
  const runOrderFlow = async () => {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      const snapshot = loadSnapshot()
      const textPromise = snapshot.then((data) => {
        if (!data) throw new BlockedOrder()
        return new Blob([formatOrderText(data)], { type: 'text/plain' })
      })
      textPromise.catch(() => {})
      let writeError = false
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': textPromise })])
      } catch {
        writeError = true
      }
      const data = await snapshot
      if (!data) return
      if (writeError) {
        setFallback({ text: formatOrderText(data), ids: data.map((e) => e.activistId) })
        return
      }
      setCopiedIds(data.map((e) => e.activistId))
      return
    }
    const data = await loadSnapshot()
    if (!data) return
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
      await navigator.clipboard.writeText(formatOrderText(data))
    } catch {
      toast.error(s.copyFailed)
      return
    }
    setCopiedIds(data.map((e) => e.activistId))
  }

  const copyFromFallback = async () => {
    if (!fallback) return
    try {
      await navigator.clipboard.writeText(fallback.text)
    } catch {
      toast.error(s.copyFailed)
      return
    }
    setCopiedIds(fallback.ids)
    setFallback(null)
  }

  const confirmSent = () => {
    if (!copiedIds) return
    order.mutate(copiedIds, {
      onSuccess: () => {
        setCopiedIds(null)
        toast.success(s.ordered)
      },
      onError: (e) => toast.error(errorMessage(e)),
    })
  }

  return (
    <Page title={s.title}>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="min-h-11" onClick={() => setPickerOpen(true)}>
          {s.add}
        </Button>
        <Button className="min-h-11" disabled={drafted.size === 0 || starting} onClick={() => void startOrder()}>
          {s.order}
        </Button>
      </div>

      <ListState query={query} empty={s.empty}>
        {(entries) => (
          <ul className="flex flex-col gap-3">
            {entries.map((entry) => (
              <DraftRow
                key={entry.activistId}
                entry={entry}
                onRemove={() => remove.mutate(entry.activistId, { onError: (e) => toast.error(errorMessage(e)) })}
              />
            ))}
          </ul>
        )}
      </ListState>

      <AddToOrderSheet open={pickerOpen} onOpenChange={setPickerOpen} drafted={drafted} />

      <Dialog open={missing !== null} onOpenChange={(open) => !open && setMissing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{s.missingFacultyTitle}</DialogTitle>
            <DialogDescription>{s.missingFacultyBody}</DialogDescription>
          </DialogHeader>
          <ul className="list-disc pl-5 text-sm">
            {(missing ?? []).map((name, i) => (
              <li key={i}>{name}</li>
            ))}
          </ul>
          <DialogFooter>
            <Button className="min-h-11" onClick={() => setMissing(null)}>
              {s.acknowledge}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={fallback !== null} onOpenChange={(open) => !open && setFallback(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{s.fallbackTitle}</DialogTitle>
            <DialogDescription>{s.fallbackBody}</DialogDescription>
          </DialogHeader>
          <Textarea readOnly rows={8} value={fallback?.text ?? ''} />
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setFallback(null)}>
              {strings.common.cancel}
            </Button>
            <Button className="min-h-11" onClick={() => void copyFromFallback()}>
              {s.fallbackCopy}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={copiedIds !== null}
        onOpenChange={(open) => !open && setCopiedIds(null)}
        title={s.copiedTitle}
        description={s.copiedBody}
        confirmLabel={s.sent}
        pending={order.isPending}
        onConfirm={confirmSent}
      />
    </Page>
  )
}

function DraftRow({ entry, onRemove }: { entry: DraftEntry; onRemove: () => void }) {
  const name = `${entry.firstName} ${entry.lastName}`
  const noFaculty = missingFaculty([entry]).length > 0
  return (
    <li aria-label={name}>
      <Card className="gap-3 py-4">
        <CardContent className="flex items-start gap-2 px-4 text-sm">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h3 className="text-base font-semibold break-words">{name}</h3>
            {noFaculty ? (
              <p className="text-destructive">{s.noFaculty}</p>
            ) : (
              <p className="break-words">{entry.facultyOrProfession}</p>
            )}
            <p className="text-muted-foreground">{strings.activists.types[entry.type]}</p>
          </div>
          <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={s.remove(name)} onClick={onRemove}>
            <X aria-hidden />
          </Button>
        </CardContent>
      </Card>
    </li>
  )
}
