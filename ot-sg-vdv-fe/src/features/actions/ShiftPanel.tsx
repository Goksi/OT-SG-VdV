import { useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { strings } from '@/i18n/strings'
import { errorMessage } from '@/lib/api'
import type { ActivistRef, ShiftView } from '@/types/api'
import { useRemoveSignup } from './api'
import { PasteImportSheet } from './PasteImportSheet'
import { SignupPickerSheet } from './SignupPickerSheet'

const d = strings.actions.detail

function personName(a: ActivistRef): string {
  return `${a.firstName} ${a.lastName}`
}

/**
 * One shift: its sign-ups as chips, plus the edit buttons while the action is ACTIVE.
 * `actions` is an extension slot next to "Додај из листе".
 */
export function ShiftPanel({
  shift,
  readOnly,
  actions,
}: {
  shift: ShiftView
  readOnly: boolean
  actions?: ReactNode
}) {
  const remove = useRemoveSignup(shift.id)
  const [picking, setPicking] = useState(false)
  const [pasting, setPasting] = useState(false)

  return (
    <section className="flex flex-col gap-3" aria-label={d.shiftLabel(shift.number)}>
      <h3 className="text-base font-semibold">{d.signups(shift.signups.length)}</h3>
      {shift.signups.length === 0 ? (
        <p className="text-sm text-muted-foreground">{d.noSignups}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {shift.signups.map((a) => (
            <li
              key={a.id}
              className={`inline-flex min-h-11 items-center gap-1 rounded-full border bg-white text-sm ${readOnly ? 'px-4' : 'pl-4'}`}
            >
              <span className="break-words">{personName(a) + (a.deleted ? d.deletedSuffix : '')}</span>
              {!readOnly && (
                <button
                  type="button"
                  aria-label={d.removeSignup(personName(a))}
                  disabled={remove.isPending}
                  className="flex size-11 items-center justify-center rounded-full text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                  onClick={() => remove.mutate(a.id, { onError: (e) => toast.error(errorMessage(e)) })}
                >
                  <X className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!readOnly && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="min-h-11" onClick={() => setPicking(true)}>
              {d.addFromList}
            </Button>
            <Button variant="outline" className="min-h-11" onClick={() => setPasting(true)}>
              {strings.actions.paste.button}
            </Button>
            {actions}
          </div>
          <SignupPickerSheet open={picking} onOpenChange={setPicking} shift={shift} />
          <PasteImportSheet open={pasting} onOpenChange={setPasting} shift={shift} />
        </>
      )}
    </section>
  )
}
