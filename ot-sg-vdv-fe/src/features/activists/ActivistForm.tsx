import { useId, useState, type FormEvent } from 'react'
import { RadioGroup as RadioGroupPrimitive } from 'radix-ui'
import { toggleChip } from '@/components/patterns/chips'
import { FormFooter } from '@/components/patterns/form-sheet'
import { LabelledSelect } from '@/components/patterns/labelled-select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { strings } from '@/i18n/strings'
import { ACCREDITATIONS } from './accreditation'
import { ApiError, errorMessage, fieldErrorMessage } from '@/lib/api'
import { formatPhone } from '@/lib/format'
import type { Accreditation, ActivistDetail, ActivistRequest, ActivistType, Gender } from '@/types/api'

type TextField = 'firstName' | 'lastName' | 'phone' | 'email' | 'facultyOrProfession'
type FlagField = 'trainingCompleted' | 'whatsappJoined'
type FieldName = TextField | 'type' | 'gender'

type Values = Record<TextField, string> &
  Record<FlagField, boolean> & {
    type: ActivistType | null
    gender: Gender | null
    accreditation: Accreditation
  }

const FLAGS: FlagField[] = ['trainingCompleted', 'whatsappJoined']
const TYPES: ActivistType[] = ['STUDENT', 'CITIZEN']
const GENDERS: Gender[] = ['MALE', 'FEMALE']
/** Visual asterisk on required labels; `aria-required` is what tells assistive tech the field is required. */
const REQUIRED_MARK = "after:text-primary after:content-['*']"
const REQUIRED: FieldName[] = ['firstName', 'lastName', 'phone', 'type', 'gender']

function initialValues(activist?: ActivistDetail, initial?: Partial<ActivistRequest>): Values {
  const source: Partial<ActivistRequest> = activist
    ? { ...activist, phone: formatPhone(activist.phone) }
    : (initial ?? {})
  return {
    firstName: source.firstName ?? '',
    lastName: source.lastName ?? '',
    phone: source.phone ?? '',
    email: source.email ?? '',
    facultyOrProfession: source.facultyOrProfession ?? '',
    trainingCompleted: source.trainingCompleted ?? false,
    accreditation: source.accreditation ?? 'NOT_ORDERED',
    whatsappJoined: source.whatsappJoined ?? false,
    type: source.type ?? null,
    gender: source.gender ?? null,
  }
}

function toRequest(v: Values): ActivistRequest {
  const optional = (s: string) => (s.trim() === '' ? null : s.trim())
  return {
    firstName: v.firstName.trim(),
    lastName: v.lastName.trim(),
    email: optional(v.email),
    phone: v.phone.trim(),
    trainingCompleted: v.trainingCompleted,
    accreditation: v.accreditation,
    whatsappJoined: v.whatsappJoined,
    type: v.type as ActivistType,
    facultyOrProfession: optional(v.facultyOrProfession),
    gender: v.gender as Gender,
  }
}

function missingRequired(v: Values): Partial<Record<FieldName, string>> {
  const errors: Partial<Record<FieldName, string>> = {}
  for (const field of REQUIRED) {
    const value = v[field]
    if (value === null || (typeof value === 'string' && value.trim() === '')) {
      errors[field] = strings.fieldErrors.REQUIRED
    }
  }
  return errors
}

/**
 * The activist fields (frontend plan §F3). The faculty/profession field appears once a type is chosen, labelled
 * "Факултет" or "Занимање"; switching the type clears it. `onSubmit` rejects with the API error to show it.
 */
export function ActivistForm({
  activist,
  initial,
  pending,
  onSubmit,
}: {
  activist?: ActivistDetail
  initial?: Partial<ActivistRequest>
  pending: boolean
  onSubmit: (request: ActivistRequest) => Promise<unknown>
}) {
  const [values, setValues] = useState<Values>(() => initialValues(activist, initial))
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const f = strings.activists.form

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((v) => ({ ...v, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const setType = (type: ActivistType) => {
    // A faculty is not a profession: changing the type empties the shared field.
    setValues((v) => (v.type === type ? v : { ...v, type, facultyOrProfession: '' }))
    setErrors((e) => ({ ...e, type: undefined, facultyOrProfession: undefined }))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setServerError(null)
    const missing = missingRequired(values)
    if (Object.keys(missing).length > 0) {
      setErrors(missing)
      return
    }
    try {
      await onSubmit(toRequest(values))
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors.length > 0) {
        const fieldErrors: Partial<Record<FieldName, string>> = {}
        for (const fe of e.fieldErrors) fieldErrors[fe.field as FieldName] = fieldErrorMessage(fe.code)
        setErrors(fieldErrors)
      } else {
        setServerError(errorMessage(e))
      }
    }
  }

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-4 overflow-y-auto px-4">
        <TextInput label={f.firstName} name="firstName" values={values} errors={errors} set={set} autoComplete="given-name" />
        <TextInput label={f.lastName} name="lastName" values={values} errors={errors} set={set} autoComplete="family-name" />
        <TextInput label={f.phone} name="phone" values={values} errors={errors} set={set} type="tel" inputMode="tel" autoComplete="tel" />
        <TextInput label={f.email} name="email" values={values} errors={errors} set={set} type="email" inputMode="email" autoComplete="email" />

        <ChipRadioGroup
          label={f.type}
          error={errors.type}
          value={values.type}
          options={TYPES.map((t) => ({ value: t, label: strings.activists.types[t] }))}
          onChange={setType}
        />

        <ChipRadioGroup
          label={f.gender}
          error={errors.gender}
          value={values.gender}
          options={GENDERS.map((g) => ({ value: g, label: strings.activists.genders[g] }))}
          onChange={(g) => set('gender', g)}
        />

        {values.type && (
          <TextInput
            label={values.type === 'STUDENT' ? f.faculty : f.profession}
            name="facultyOrProfession"
            values={values}
            errors={errors}
            set={set}
            required={false}
          />
        )}

        <LabelledSelect
          label={strings.activists.accreditation.label}
          value={values.accreditation}
          options={ACCREDITATIONS.map((s) => ({ value: s, label: strings.activists.accreditation.states[s] }))}
          onChange={(s) => set('accreditation', s)}
        />

        <div className="flex flex-col divide-y rounded-xl border bg-white">
          {FLAGS.map((flag) => (
            <SwitchRow key={flag} label={f[flag]} checked={values[flag]} onChange={(on) => set(flag, on)} />
          ))}
        </div>

        {activist && <p className="text-sm text-muted-foreground">{f.actionCount(activist.actionCount)}</p>}
      </div>
      <FormFooter serverError={serverError} pending={pending} />
    </form>
  )
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  )
}

function TextInput({
  label,
  name,
  values,
  errors,
  set,
  required,
  ...input
}: {
  label: string
  name: TextField
  values: Values
  errors: Partial<Record<FieldName, string>>
  set: (key: TextField, value: string) => void
  required?: boolean
} & Pick<React.ComponentProps<'input'>, 'type' | 'inputMode' | 'autoComplete'>) {
  const id = useId()
  const errorId = `${id}-error`
  const isRequired = required ?? REQUIRED.includes(name)
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className={isRequired ? REQUIRED_MARK : undefined}>
        {label}
      </Label>
      <Input
        id={id}
        name={name}
        className="min-h-11 bg-white"
        value={values[name]}
        aria-required={isRequired ? true : undefined}
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={errors[name] ? errorId : undefined}
        onChange={(e) => set(name, e.target.value)}
        {...input}
      />
      <FieldError id={errorId} message={errors[name]} />
    </div>
  )
}

/**
 * A required single choice shown as brown toggle chips. It is a real radio group (arrow keys, `aria-checked`,
 * `aria-required`), so assistive tech hears it as a required choice.
 */
function ChipRadioGroup<T extends string>({
  label,
  error,
  value,
  options,
  onChange,
}: {
  label: string
  error?: string
  value: T | null
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-2">
      <span id={`${id}-label`} className={`text-sm font-medium ${REQUIRED_MARK}`}>
        {label}
      </span>
      <RadioGroupPrimitive.Root
        required
        value={value ?? ''}
        onValueChange={(v) => onChange(v as T)}
        aria-labelledby={`${id}-label`}
        aria-describedby={error ? `${id}-error` : undefined}
        aria-invalid={error ? true : undefined}
        orientation="horizontal"
        className="flex flex-wrap gap-2"
      >
        {options.map((o) => (
          <RadioGroupPrimitive.Item key={o.value} value={o.value} className={toggleChip(value === o.value)}>
            {o.label}
          </RadioGroupPrimitive.Item>
        ))}
      </RadioGroupPrimitive.Root>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  )
}

function SwitchRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId()
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 px-4 py-2">
      <Label htmlFor={id} className="font-normal">
        {label}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}
