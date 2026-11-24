import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Plus, Search } from 'lucide-react'
import { Page } from '@/app/AppShell'
import { ListState } from '@/components/patterns/list-state'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { strings } from '@/i18n/strings'
import { formatPhone } from '@/lib/format'
import type { ActivistSummary } from '@/types/api'
import { ActivistFilters } from './ActivistFilters'
import { ActivistFormSheet } from './ActivistFormSheet'
import { filterFromParams } from './filter'
import { useActivists } from './api'

const SEARCH_DEBOUNCE_MS = 300

export function ActivistsPage() {
  const [params, setParams] = useSearchParams()
  const filter = useMemo(() => filterFromParams(params), [params])
  const [search, setSearch] = useState(filter.q ?? '')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      const q = search.trim()
      if ((filter.q ?? '') === q) return
      setParams(
        (p) => {
          if (q) p.set('q', q)
          else p.delete('q')
          return p
        },
        { replace: true },
      )
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [search, filter.q, setParams])

  const setFilter = (key: string, value: string | null) =>
    setParams(
      (p) => {
        if (value === null) p.delete(key)
        else p.set(key, value)
        return p
      },
      { replace: true },
    )

  const query = useActivists(filter)
  const items = query.data?.pages.flatMap((p) => p.items)

  return (
    <Page title={strings.activists.title}>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label={strings.activists.searchLabel}
          placeholder={strings.activists.searchPlaceholder}
          className="min-h-11 bg-white pl-9"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <ActivistFilters filter={filter} onChange={setFilter} />

      <ListState
        query={{ data: items, isPending: query.isPending, isError: query.isError, refetch: query.refetch }}
        empty={strings.activists.empty}
      >
        {(activists) => (
          <>
            <ul className="flex flex-col gap-3 md:hidden">
              {activists.map((a) => (
                <ActivistCard key={a.id} activist={a} />
              ))}
            </ul>
            <ActivistTable activists={activists} />
            {query.hasNextPage && (
              <Button
                variant="outline"
                className="min-h-11 self-center"
                disabled={query.isFetchingNextPage}
                onClick={() => void query.fetchNextPage()}
              >
                {strings.activists.loadMore}
              </Button>
            )}
          </>
        )}
      </ListState>
      <div className="h-20" aria-hidden />

      <button
        type="button"
        aria-label={strings.activists.add}
        className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none md:bottom-6"
        onClick={() => setCreating(true)}
      >
        <Plus className="size-6" />
      </button>
      <ActivistFormSheet open={creating} onOpenChange={setCreating} />
    </Page>
  )
}

function fullName(a: ActivistSummary) {
  return `${a.firstName} ${a.lastName}`
}

function PhoneLink({ phone }: { phone: string }) {
  return (
    <a href={`tel:${phone}`} className="text-foreground underline-offset-4 hover:underline">
      {formatPhone(phone)}
    </a>
  )
}

function ActivistCard({ activist: a }: { activist: ActivistSummary }) {
  return (
    <li>
      <Card className="gap-2 py-4">
        <CardContent className="flex flex-col gap-1.5 px-4 text-sm">
          <Link to={`/aktivisti/${a.id}`} className="text-base font-semibold break-words text-foreground">
            {fullName(a)}
          </Link>
          <PhoneLink phone={a.phone} />
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Badge variant="outline">{strings.activists.types[a.type]}</Badge>
            <span className="text-muted-foreground">{strings.activists.actionCount(a.actionCount)}</span>
          </div>
        </CardContent>
      </Card>
    </li>
  )
}

function ActivistTable({ activists }: { activists: ActivistSummary[] }) {
  const c = strings.activists.columns
  return (
    <Card className="hidden py-0 md:block">
      <table className="w-full text-sm">
        <thead className="border-b text-left text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">{c.name}</th>
            <th className="px-4 py-3 font-medium">{c.phone}</th>
            <th className="px-4 py-3 font-medium">{c.type}</th>
            <th className="px-4 py-3 text-right font-medium">{c.actions}</th>
          </tr>
        </thead>
        <tbody>
          {activists.map((a) => (
            <tr key={a.id} className="border-b last:border-0 hover:bg-accent/50">
              <td className="px-4 py-3">
                <Link to={`/aktivisti/${a.id}`} className="font-semibold text-foreground">
                  {fullName(a)}
                </Link>
              </td>
              <td className="px-4 py-3">
                <PhoneLink phone={a.phone} />
              </td>
              <td className="px-4 py-3">{strings.activists.types[a.type]}</td>
              <td className="px-4 py-3 text-right">{a.actionCount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}
