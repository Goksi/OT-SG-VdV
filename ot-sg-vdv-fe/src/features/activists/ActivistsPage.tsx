import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Download, Plus, Search, SlidersHorizontal } from 'lucide-react'
import { Page } from '@/app/AppShell'
import { tapLink } from '@/components/patterns/links'
import { ListState } from '@/components/patterns/list-state'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { strings } from '@/i18n/strings'
import { formatPhone } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { ActivistSummary } from '@/types/api'
import { ActiveFilterChips } from './ActiveFilterChips'
import { ActivistFilterSheet } from './ActivistFilterSheet'
import { ActivistFilterControls } from './ActivistFilterControls'
import { ActivistFormSheet } from './ActivistFormSheet'
import { ExportActivistsDialog } from './ExportActivistsDialog'
import { ResetFiltersButton } from './ResetFiltersButton'
import { countActiveFilters, FILTER_KEYS, filterFromParams, type FilterKey } from './filter'
import { useActivists } from './api'

const SEARCH_DEBOUNCE_MS = 300

export function ActivistsPage() {
  const [params, setParams] = useSearchParams()
  const filter = useMemo(() => filterFromParams(params), [params])
  const [search, setSearch] = useState(filter.q ?? '')
  const [creating, setCreating] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)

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

  const setFilter = (key: FilterKey, value: string | null) =>
    setParams(
      (p) => {
        if (value === null) p.delete(key)
        else p.set(key, value)
        return p
      },
      { replace: true },
    )

  const resetFilters = () =>
    setParams(
      (p) => {
        for (const key of FILTER_KEYS) p.delete(key)
        return p
      },
      { replace: true },
    )

  const query = useActivists(filter)
  const total = query.isPlaceholderData ? undefined : query.data?.pages[0]?.totalElements
  const items = query.data?.pages.flatMap((p) => p.items)

  return (
    <Page wide title={strings.activists.title}>
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[18rem_1fr] lg:items-start lg:gap-6">
        <aside aria-label={strings.activists.filterPanel.title} className="hidden lg:block">
          <Card className="bg-white">
            <CardHeader>
              <CardTitle>{strings.activists.filterPanel.title}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <ActivistFilterControls filter={filter} onChange={setFilter} />
              <ResetFiltersButton filter={filter} onReset={resetFilters} className="self-start" />
              <ExportButton className="w-full" onClick={() => setExportOpen(true)} />
            </CardContent>
          </Card>
        </aside>
        <div className="flex min-w-0 flex-col gap-4">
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

          <div className="flex flex-wrap gap-2 lg:hidden">
            <Button variant="outline" className="min-h-11" onClick={() => setFiltersOpen(true)}>
              <SlidersHorizontal className="size-4" aria-hidden />
              {strings.activists.filterPanel.button(countActiveFilters(filter))}
            </Button>
            <ExportButton onClick={() => setExportOpen(true)} />
          </div>
          <ActiveFilterChips filter={filter} onRemove={(key) => setFilter(key, null)} />
          <ActivistFilterSheet
            open={filtersOpen}
            onOpenChange={setFiltersOpen}
            filter={filter}
            onChange={setFilter}
            onReset={resetFilters}
            total={total}
          />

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
        </div>
      </div>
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
      <ExportActivistsDialog open={exportOpen} onOpenChange={setExportOpen} />
    </Page>
  )
}

function ExportButton({ className, onClick }: { className?: string; onClick: () => void }) {
  return (
    <Button variant="outline" className={cn('min-h-11', className)} onClick={onClick}>
      <Download className="size-4" aria-hidden />
      {strings.activists.export.button}
    </Button>
  )
}

function fullName(a: ActivistSummary) {
  return `${a.firstName} ${a.lastName}`
}

function PhoneLink({ phone }: { phone: string }) {
  return (
    <a href={`tel:${phone}`} className={tapLink}>
      {formatPhone(phone)}
    </a>
  )
}

function ActivistCard({ activist: a }: { activist: ActivistSummary }) {
  return (
    <li>
      <Card className="gap-2 py-2">
        <CardContent className="flex flex-col px-4 text-sm">
          <Link to={`/aktivisti/${a.id}`} className={`${tapLink} text-base font-semibold break-words`}>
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
              <td className="px-4 py-1">
                <Link to={`/aktivisti/${a.id}`} className={`${tapLink} font-semibold`}>
                  {fullName(a)}
                </Link>
              </td>
              <td className="px-4 py-1">
                <PhoneLink phone={a.phone} />
              </td>
              <td className="px-4 py-1">{strings.activists.types[a.type]}</td>
              <td className="px-4 py-3 text-right">{a.actionCount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}
