import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { strings } from '@/i18n/strings'
import { errorMessage } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { activistsApi } from './api'

/** Asks whether to export everyone or only activists with an action, then downloads the xlsx. */
export function ExportActivistsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = strings.activists.export
  const [onlyWithActions, setOnlyWithActions] = useState(false)
  const queryClient = useQueryClient()
  const download = useMutation({
    mutationFn: (only: boolean) => activistsApi.export(only),
    // The server logs every attempt, failed ones too, so the history is stale either way.
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.exportsAll }),
  })

  // Every way of closing goes through here, so the checkbox is unchecked again the next time the dialog opens.
  const close = (next: boolean) => {
    if (!next) setOnlyWithActions(false)
    onOpenChange(next)
  }

  const confirm = () =>
    download.mutate(onlyWithActions, {
      onSuccess: () => close(false),
      onError: (e) => toast.error(errorMessage(e)),
    })

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{t.description}</DialogDescription>
        </DialogHeader>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <Checkbox checked={onlyWithActions} onCheckedChange={(v) => setOnlyWithActions(v === true)} />
          {t.onlyWithActions}
        </label>
        <DialogFooter>
          <Button variant="outline" className="min-h-11" onClick={() => close(false)}>
            {t.cancel}
          </Button>
          <Button className="min-h-11" disabled={download.isPending} onClick={confirm}>
            {download.isPending ? t.pending : t.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
