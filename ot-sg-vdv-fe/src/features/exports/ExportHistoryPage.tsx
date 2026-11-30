import { useEffect } from 'react'
import { useSearchParams } from 'react-router'
import { Page } from '@/app/AppShell'
import { LabelledSelect } from '@/components/patterns/labelled-select'
import { ListState } from '@/components/patterns/list-state'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { strings } from '@/i18n/strings'
import { formatDateTime } from '@/lib/format'
import type { ExportHistoryEntry } from '@/types/api'
import { DEFAULT_PAGE_SIZE, PAGE_SIZES, useExportHistory } from './api'

const MAX_PAGE = 1_000_000

/** 1-based page from the URL; anything that is not an integer in 1..MAX_PAGE means the first page. */
function parsePage(value: string | null): number {
  const n = Number(value)
  return value !== null && Number.isInteger(n) && n >= 1 && n <= MAX_PAGE ? n : 1
}

function parseSize(value: string | null): number {
  const n = Number(value)
  return PAGE_SIZES.find((s) => s === n) ?? DEFAULT_PAGE_SIZE
}

export function ExportHistoryPage() {
  const [params, setParams] = useSearchParams()
  const page = parsePage(params.get('page'))
  const size = parseSize(params.get('size'))
  const query = useExportHistory(page - 1, size)

  const totalElements = query.data?.totalElements ?? 0
  const totalPages = Math.max(1, Math.ceil(totalElements / size))

  // Past the end, the effect below is about to replace the URL: show the skeleton, not an empty list.
  // After the redirect, the kept previous (past-the-end, empty) data is still shown until the real page arrives.
  const pastTheEnd =
    totalElements > 0 && (page > totalPages || (query.isPlaceholderData && query.data?.items.length === 0))

  const update = (nextPage: number, nextSize: number) =>
    setParams(
      (p) => {
        if (nextPage === 1) p.delete('page')
        else p.set('page', String(nextPage))
        if (nextSize === DEFAULT_PAGE_SIZE) p.delete('size')
        else p.set('size', String(nextSize))
        return p
      },
      { replace: true },
    )

  // A stale or hand-edited URL past the end lands on the last page instead of an empty list.
  useEffect(() => {
    if (query.data && query.data.totalElements > 0 && page > totalPages) {
      setParams(
        (p) => {
          if (totalPages === 1) p.delete('page')
          else p.set('page', String(totalPages))
          return p
        },
        { replace: true },
      )
    }
  }, [query.data, page, totalPages, setParams])

  return (
    <Page title={strings.exports.title}>
      <LabelledSelect
        label={strings.exports.pageSize}
        value={String(size)}
        options={PAGE_SIZES.map((s) => ({ value: String(s), label: String(s) }))}
        onChange={(v) => update(1, Number(v))}
      />

      <ListState
        query={pastTheEnd ? { ...query, data: undefined, isPending: true } : { ...query, data: query.data?.items }} empty={strings.exports.empty}
      >
        {(entries) => (
          <ul className="flex flex-col gap-3">
            {entries.map((entry) => (
              <ExportRow key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </ListState>

      {totalElements > 0 && !pastTheEnd && (
        <nav aria-label={strings.exports.pager} className="flex items-center justify-between gap-2">
          <Button variant="outline" className="min-h-11" disabled={page <= 1} onClick={() => update(page - 1, size)}>
            {strings.exports.previous}
          </Button>
          <span className="text-sm">{strings.exports.pageOf(page, totalPages)}</span>
          <Button variant="outline" className="min-h-11" disabled={page >= totalPages} onClick={() => update(page + 1, size)}>
            {strings.exports.next}
          </Button>
        </nav>
      )}
    </Page>
  )
}

function ExportRow({ entry }: { entry: ExportHistoryEntry }) {
  const name = entry.userDisplayName ?? strings.exports.deletedUser
  return (
    <li aria-label={name}>
      <Card className="gap-3 py-4">
        <CardContent className="flex flex-col gap-1.5 px-4 text-sm">
          <h3 className="text-base font-semibold break-words">{name}</h3>
          <p className="text-muted-foreground">{formatDateTime(entry.exportedAt)}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Badge variant="outline">{entry.onlyWithActions ? strings.exports.onlyWithActions : strings.exports.allActivists}</Badge>
            {!entry.succeeded && (
              <Badge variant="outline" className="border-destructive text-destructive">
                {strings.exports.failed}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </li>
  )
}
