import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { ActivistFormSheet } from '@/features/activists/ActivistFormSheet'
import { strings } from '@/i18n/strings'
import { formatPhone } from '@/lib/format'
import type { ActivistDetail, ActivistRef, ActivistRequest, ImportNotFound, ImportPreview } from '@/types/api'

const p = strings.actions.paste
const SKIP = 'skip'

type MatchedRow = { key: string; line: string; activist: ActivistRef; alreadySignedUp: boolean; ticked: boolean }
type NotFoundRow = ImportNotFound & { key: string }

const fullName = (a: ActivistRef) => `${a.firstName} ${a.lastName}`

function refOf(a: ActivistDetail): ActivistRef {
  return {
    id: a.id,
    firstName: a.firstName,
    lastName: a.lastName,
    phone: a.phone,
    type: a.type,
    gender: a.gender,
    deleted: false,
    accreditation: a.accreditation,
  }
}

function prefill(row: ImportNotFound): Partial<ActivistRequest> {
  const initial: Partial<ActivistRequest> = {}
  if (row.kind === 'PHONE') {
    if (row.phone) initial.phone = row.phone
  } else {
    if (row.firstName) initial.firstName = row.firstName
    if (row.lastName) initial.lastName = row.lastName
  }
  return initial
}

function Line({ children }: { children: string }) {
  return <span className="text-sm break-all text-muted-foreground">{children}</span>
}

function GroupTitle({ children }: { children: string }) {
  return <h3 className="text-base font-semibold">{children}</h3>
}

/** Review of a paste-import preview: nothing is sent until the user confirms the ticked rows. */
export function ImportReview({
  preview,
  onConfirm,
  pending = false,
}: {
  preview: ImportPreview
  onConfirm: (activistIds: number[]) => void
  pending?: boolean
}) {
  const [matched, setMatched] = useState<MatchedRow[]>(() =>
    preview.matched.map((m, i) => ({ ...m, key: `m${i}`, ticked: !m.alreadySignedUp })),
  )
  const [notFound, setNotFound] = useState<NotFoundRow[]>(() =>
    preview.notFound.map((n, i) => ({ ...n, key: `n${i}` })),
  )
  const [picks, setPicks] = useState<ReadonlyMap<number, number>>(new Map())
  const [creating, setCreating] = useState<NotFoundRow | null>(null)

  const selectedIds = useMemo(() => {
    const ids = new Set<number>()
    for (const m of matched) if (m.ticked && !m.alreadySignedUp) ids.add(m.activist.id)
    for (const id of picks.values()) ids.add(id)
    return [...ids]
  }, [matched, picks])

  const setTicked = (key: string, ticked: boolean) =>
    setMatched((rows) => rows.map((r) => (r.key === key ? { ...r, ticked } : r)))

  const pick = (index: number, value: string) =>
    setPicks((prev) => {
      const next = new Map(prev)
      if (value === SKIP) next.delete(index)
      else next.set(index, Number(value))
      return next
    })

  const created = (row: NotFoundRow, activist: ActivistDetail) => {
    setMatched((rows) => [
      ...rows,
      { key: `c${row.key}`, line: row.line, activist: refOf(activist), alreadySignedUp: false, ticked: true },
    ])
    setNotFound((rows) => rows.filter((r) => r.key !== row.key))
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4">
        <section className="flex flex-col gap-2" aria-label={p.matched(matched.length)}>
          <GroupTitle>{p.matched(matched.length)}</GroupTitle>
          <ul className="flex flex-col">
            {matched.map((m) => {
              const id = `import-${m.key}`
              return (
                <li key={m.key} className="flex min-h-11 items-center gap-3 border-b py-1">
                  <Checkbox
                    id={id}
                    disabled={m.alreadySignedUp}
                    checked={m.ticked && !m.alreadySignedUp}
                    onCheckedChange={(on) => setTicked(m.key, on === true)}
                  />
                  <Label htmlFor={id} className="min-h-11 flex-1 flex-wrap gap-x-2 break-words">
                    <span>{fullName(m.activist)}</span>
                    <Line>{m.line}</Line>
                    {m.alreadySignedUp && <span className="text-muted-foreground">{p.alreadySignedUp}</span>}
                  </Label>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="flex flex-col gap-2" aria-label={p.ambiguous(preview.ambiguous.length)}>
          <GroupTitle>{p.ambiguous(preview.ambiguous.length)}</GroupTitle>
          {preview.ambiguous.map((row, i) => (
            <div key={i} className="flex flex-col gap-1 border-b pb-2">
              <RadioGroup
                aria-label={row.line}
                value={picks.has(i) ? String(picks.get(i)) : SKIP}
                onValueChange={(v) => pick(i, v)}
              >
                <Line>{row.line}</Line>
                {row.candidates.map((c) => {
                  const id = `import-a${i}-${c.activist.id}`
                  return (
                    <div key={c.activist.id} className="flex min-h-11 items-center gap-3">
                      <RadioGroupItem value={String(c.activist.id)} id={id} disabled={c.alreadySignedUp} />
                      <Label htmlFor={id} className="min-h-11 flex-1 flex-wrap gap-x-2 break-words">
                        <span>{fullName(c.activist)}</span>
                        <span className="text-muted-foreground">{formatPhone(c.activist.phone)}</span>
                        {c.alreadySignedUp && <span className="text-muted-foreground">{p.alreadySignedUp}</span>}
                      </Label>
                    </div>
                  )
                })}
                <div className="flex min-h-11 items-center gap-3">
                  <RadioGroupItem value={SKIP} id={`import-a${i}-skip`} />
                  <Label htmlFor={`import-a${i}-skip`} className="min-h-11 flex-1">
                    {p.skip}
                  </Label>
                </div>
              </RadioGroup>
            </div>
          ))}
        </section>

        <section className="flex flex-col gap-2" aria-label={p.notFound(notFound.length)}>
          <GroupTitle>{p.notFound(notFound.length)}</GroupTitle>
          <ul className="flex flex-col">
            {notFound.map((n) => (
              <li key={n.key} className="flex min-h-11 items-center justify-between gap-3 border-b py-1">
                <Line>{n.line}</Line>
                <Button variant="outline" className="min-h-11 shrink-0" onClick={() => setCreating(n)}>
                  {p.create}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <Button
          className="min-h-11 w-full"
          disabled={selectedIds.length === 0 || pending}
          onClick={() => onConfirm(selectedIds)}
        >
          {p.addSelected(selectedIds.length)}
        </Button>
      </div>

      <ActivistFormSheet
        open={creating !== null}
        onOpenChange={(open) => {
          if (!open) setCreating(null)
        }}
        initial={creating ? prefill(creating) : undefined}
        onSaved={(a) => {
          if (creating) created(creating, a)
        }}
      />
    </div>
  )
}
