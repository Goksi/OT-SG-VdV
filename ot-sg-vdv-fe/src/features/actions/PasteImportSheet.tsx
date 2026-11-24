import { useState } from 'react'
import { toast } from 'sonner'
import { FormSheet } from '@/components/patterns/form-sheet'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { strings } from '@/i18n/strings'
import { errorMessage } from '@/lib/api'
import type { ImportPreview, ShiftView } from '@/types/api'
import { useAddSignups, useImportPreview } from './api'
import { ImportReview } from './ImportReview'

const p = strings.actions.paste

/** Step 1: paste the list; step 2: review the backend's matches and confirm. Everything resets on close. */
export function PasteImportSheet({
  open,
  onOpenChange,
  shift,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  shift: ShiftView
}) {
  const [text, setText] = useState('')
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const check = useImportPreview(shift.id)
  const add = useAddSignups(shift.id)

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setText('')
      setPreview(null)
      check.reset()
      add.reset()
    }
    onOpenChange(next)
  }

  const runCheck = () =>
    check.mutate(text, {
      onSuccess: setPreview,
      onError: (e) => toast.error(errorMessage(e)),
    })

  const confirm = (ids: number[]) =>
    add.mutate(ids, {
      onSuccess: () => {
        toast.success(p.added)
        handleOpenChange(false)
      },
      onError: (e) => toast.error(errorMessage(e)),
    })

  return (
    <FormSheet open={open} onOpenChange={handleOpenChange} title={p.title} description={p.description}>
      {preview === null ? (
        <>
          <div className="flex min-h-0 flex-1 flex-col gap-2 px-4">
            <Label htmlFor={`paste-${shift.id}`}>{p.textLabel}</Label>
            <Textarea
              id={`paste-${shift.id}`}
              className="min-h-40 flex-1"
              maxLength={20000}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
          <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <Button
              className="min-h-11 w-full"
              disabled={text.trim() === '' || check.isPending}
              onClick={runCheck}
            >
              {p.check}
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="px-4">
            <Button variant="ghost" className="min-h-11" onClick={() => setPreview(null)}>
              {p.back}
            </Button>
          </div>
          <ImportReview preview={preview} onConfirm={confirm} pending={add.isPending} />
        </>
      )}
    </FormSheet>
  )
}
