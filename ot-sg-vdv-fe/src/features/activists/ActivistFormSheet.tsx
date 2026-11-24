import { toast } from 'sonner'
import { FormSheet } from '@/components/patterns/form-sheet'
import { strings } from '@/i18n/strings'
import type { ActivistDetail, ActivistRequest } from '@/types/api'
import { ActivistForm } from './ActivistForm'
import { useCreateActivist, useUpdateActivist } from './api'

/**
 * Create or edit an activist in a bottom drawer (D25). `initial` prefills a new activist (paste-import quick create,
 * FE-10). On success: toast "Сачувано", `onSaved`, close. On error the drawer stays open with the message.
 */
export function ActivistFormSheet({
  open,
  onOpenChange,
  activist,
  initial,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  activist?: ActivistDetail
  initial?: Partial<ActivistRequest>
  onSaved?: (activist: ActivistDetail) => void
}) {
  const create = useCreateActivist()
  const update = useUpdateActivist()
  const f = strings.activists.form

  const save = async (request: ActivistRequest) => {
    const saved = activist
      ? await update.mutateAsync({ id: activist.id, body: request })
      : await create.mutateAsync(request)
    toast.success(f.saved)
    onSaved?.(saved)
    onOpenChange(false)
  }

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={activist ? f.editTitle : f.createTitle}
      description={f.description}
    >
      {open && (
        <ActivistForm
          key={activist?.id ?? 'new'}
          activist={activist}
          initial={initial}
          pending={create.isPending || update.isPending}
          onSubmit={save}
        />
      )}
    </FormSheet>
  )
}
