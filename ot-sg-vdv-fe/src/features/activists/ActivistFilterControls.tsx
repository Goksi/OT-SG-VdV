import { LabelledSelect } from '@/components/patterns/labelled-select'
import { SegmentedChoice } from '@/components/patterns/segmented-choice'
import { strings } from '@/i18n/strings'
import type { ActivistType, Gender } from '@/types/api'
import type { ActivistFilter } from './api'
import { ACCREDITATIONS } from './accreditation'
import type { FilterKey, FlagKey } from './filter'

const TYPES: ActivistType[] = ['STUDENT', 'CITIZEN']
const GENDERS: Gender[] = ['MALE', 'FEMALE']
/** Radix Select cannot use `''` as an option value, so "any state" is this sentinel. */
const ANY = 'ANY'

/** The activist filters: segmented choices plus an accreditation dropdown; "no filter" is emitted as `null`. */
export function ActivistFilterControls({
  filter,
  onChange,
}: {
  filter: ActivistFilter
  onChange: (key: FilterKey, value: string | null) => void
}) {
  const p = strings.activists.filterPanel
  const emit = (key: FilterKey) => (value: string) => onChange(key, value === '' ? null : value)
  const flagChoice = (key: FlagKey) => (
    <SegmentedChoice
      label={p.flags[key]}
      value={filter[key] === undefined ? '' : String(filter[key])}
      options={[
        { value: '', label: p.any },
        { value: 'true', label: p.yes },
        { value: 'false', label: p.no },
      ]}
      onChange={emit(key)}
    />
  )
  return (
    <div className="flex flex-col gap-4">
      <SegmentedChoice
        label={p.type}
        value={filter.type ?? ''}
        options={[
          { value: '', label: p.all },
          ...TYPES.map((t) => ({ value: t as string, label: strings.activists.types[t] })),
        ]}
        onChange={emit('type')}
      />
      <SegmentedChoice
        label={p.gender}
        value={filter.gender ?? ''}
        options={[
          { value: '', label: p.all },
          ...GENDERS.map((g) => ({ value: g as string, label: strings.activists.genders[g] })),
        ]}
        onChange={emit('gender')}
      />
      {flagChoice('trainingCompleted')}
      <LabelledSelect
        label={strings.activists.accreditation.label}
        value={filter.accreditation ?? ANY}
        options={[
          { value: ANY, label: p.any },
          ...ACCREDITATIONS.map((a) => ({ value: a as string, label: strings.activists.accreditation.states[a] })),
        ]}
        onChange={(v) => onChange('accreditation', v === ANY ? null : v)}
      />
      {flagChoice('whatsappJoined')}
    </div>
  )
}
