import { useId, useState, type FormEvent } from 'react'
import { RadioGroup as RadioGroupPrimitive } from 'radix-ui'
import { toast } from 'sonner'
import { toggleChip } from '@/components/patterns/chips'
import { ConfirmDialog } from '@/components/patterns/confirm-dialog'
import { FormFooter, FormSheet } from '@/components/patterns/form-sheet'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { strings } from '@/i18n/strings'
import { ApiError, errorMessage, fieldErrorMessage } from '@/lib/api'
import type { ActionDetail, ActionRequest } from '@/types/api'
import { useCreateAction, useUpdateAction } from './api'

type TextField = 'name' | 'date' | 'location'
type Values = Record<TextField, string> & { shiftCount: 1 | 2 }
type Errors = Partial<Record<TextField, string>>

const TEXT_FIELDS: TextField[] = ['name', 'date', 'location']
const SHIFT_COUNTS = [1, 2] as const
/** Visual asterisk on required labels; `aria-required` is what tells assistive tech the field is required. */
const REQUIRED_MARK = "after:text-primary after:content-['*']"

function initialValues(action?: ActionDetail): Values {
  return {
    name: action?.name ?? '',
    date: action?.date ?? '',
    location: action?.location ?? '',
    shiftCount: action?.shifts.length === 2 ? 2 : 1,
  }
}

function toRequest(v: Values): ActionRequest {
  return { name: v.name.trim(), date: v.date, location: v.location.trim(), shiftCount: v.shiftCount }
}

/** True when going to one shift would delete sign-ups or teams of shift 2 (D14). */
function losesShift2Data(action: ActionDetail | undefined, shiftCount: 1 | 2): boolean {
  if (!action || shiftCount === 2) return false
  const shift2 = action.shifts.find((s) => s.number === 2)
  return shift2 !== undefined && (shift2.signups.length > 0 || shift2.teams.length > 0)
}

/**
 * Create or edit an action in a bottom drawer. Editing down to one shift while shift 2 holds sign-ups or teams
 * warns inline and asks for confirmation before the PUT (D14). On success: toast, `onSaved`, close.
 */
export function ActionFormSheet({
  open,
  onOpenChange,
  action,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  action?: ActionDetail
  onSaved?: (action: ActionDetail) => void
}) {
  const create = useCreateAction()
  const update = useUpdateAction()
  const f = strings.actions.form

  const save = async (request: ActionRequest) => {
    const saved = action
      ? await update.mutateAsync({ id: action.id, body: request })
      : await create.mutateAsync(request)
    toast.success(f.saved)
    onSaved?.(saved)
    onOpenChange(false)
  }

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={action ? f.editTitle : f.createTitle}
      description={f.description}
    >
      {open && (
        <ActionForm
          key={action?.id ?? 'new'}
          action={action}
          pending={create.isPending || update.isPending}
          onSubmit={save}
        />
      )}
    </FormSheet>
  )
}

function ActionForm({
  action,
  pending,
  onSubmit,
}: {
  action?: ActionDetail
  pending: boolean
  onSubmit: (request: ActionRequest) => Promise<unknown>
}) {
  const [values, setValues] = useState<Values>(() => initialValues(action))
  const [errors, setErrors] = useState<Errors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const f = strings.actions.form
  const labels: Record<TextField, string> = { name: f.name, date: f.date, location: f.location }
  const warn = losesShift2Data(action, values.shiftCount)

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((v) => ({ ...v, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const send = async () => {
    setServerError(null)
    try {
      await onSubmit(toRequest(values))
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors.length > 0) {
        const fieldErrors: Errors = {}
        for (const fe of e.fieldErrors) fieldErrors[fe.field as TextField] = fieldErrorMessage(fe.code)
        setErrors(fieldErrors)
      } else {
        setServerError(errorMessage(e))
      }
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setServerError(null)
    const missing: Errors = {}
    for (const field of TEXT_FIELDS) {
      if (values[field].trim() === '') missing[field] = strings.fieldErrors.REQUIRED
    }
    if (Object.keys(missing).length > 0) {
      setErrors(missing)
      return
    }
    if (warn) setConfirming(true)
    else void send()
  }

  return (
    <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-4 overflow-y-auto px-4">
        {TEXT_FIELDS.map((name) => (
          <TextInput
            key={name}
            label={labels[name]}
            name={name}
            type={name === 'date' ? 'date' : 'text'}
            value={values[name]}
            error={errors[name]}
            onChange={(v) => set(name, v)}
          />
        ))}
        <ShiftCountChoice value={values.shiftCount} onChange={(n) => set('shiftCount', n)} />
        {warn && (
          <p role="status" className="rounded-md border border-destructive bg-white p-3 text-sm text-destructive">
            {f.shift2Warning}
          </p>
        )}
      </div>
      <FormFooter serverError={serverError} pending={pending} />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={f.confirmShiftsTitle}
        description={f.shift2Warning}
        confirmLabel={f.confirmShiftsConfirm}
        destructive
        pending={pending}
        onConfirm={() => {
          setConfirming(false)
          void send()
        }}
      />
    </form>
  )
}

function TextInput({
  label,
  name,
  type,
  value,
  error,
  onChange,
}: {
  label: string
  name: TextField
  type: 'text' | 'date'
  value: string
  error?: string
  onChange: (value: string) => void
}) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className={REQUIRED_MARK}>
        {label}
      </Label>
      <Input
        id={id}
        name={name}
        type={type}
        className="min-h-11 bg-white"
        value={value}
        aria-required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

function ShiftCountChoice({ value, onChange }: { value: 1 | 2; onChange: (value: 1 | 2) => void }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-2">
      <span id={`${id}-label`} className="text-sm font-medium">
        {strings.actions.form.shiftCount}
      </span>
      <RadioGroupPrimitive.Root
        value={String(value)}
        onValueChange={(v) => onChange(v === '2' ? 2 : 1)}
        aria-labelledby={`${id}-label`}
        orientation="horizontal"
        className="flex flex-wrap gap-2"
      >
        {SHIFT_COUNTS.map((n) => (
          <RadioGroupPrimitive.Item key={n} value={String(n)} className={toggleChip(value === n)}>
            {n}
          </RadioGroupPrimitive.Item>
        ))}
      </RadioGroupPrimitive.Root>
    </div>
  )
}
