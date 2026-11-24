import { SegmentedChoice } from '@/components/patterns/segmented-choice'
import { strings } from '@/i18n/strings'
import type { ActivistType, Gender } from '@/types/api'
import type { ActivistFilter } from './api'
import { FLAG_KEYS, type FilterKey } from './filter'

const TYPES: ActivistType[] = ['STUDENT', 'CITIZEN']
const GENDERS: Gender[] = ['MALE', 'FEMALE']

/** The six activist filters as segmented choices; `''` is the "no filter" option and is emitted as `null`. */
export function ActivistFilterControls({
  filter,
  onChange,
}: {
  filter: ActivistFilter
  onChange: (key: FilterKey, value: string | null) => void
}) {
  const p = strings.activists.filterPanel
  const emit = (key: FilterKey) => (value: string) => onChange(key, value === '' ? null : value)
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
      {FLAG_KEYS.map((key) => (
        <SegmentedChoice
          key={key}
          label={p.flags[key]}
          value={filter[key] === undefined ? '' : String(filter[key])}
          options={[
            { value: '', label: p.any },
            { value: 'true', label: p.yes },
            { value: 'false', label: p.no },
          ]}
          onChange={emit(key)}
        />
      ))}
    </div>
  )
}
