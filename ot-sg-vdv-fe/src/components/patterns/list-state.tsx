import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { strings } from '@/i18n/strings'
import { cn } from '@/lib/utils'

type ListQuery<T> = {
  data: T[] | undefined
  isPending: boolean
  isError: boolean
  refetch: () => unknown
}

/**
 * Shared loading / error / empty handling for admin lists. A failed refetch keeps the stale
 * list and shows a short alert above it; both error states offer a retry.
 */
export function ListState<T>({
  query,
  empty,
  loadError = strings.common.loadError,
  skeletonClassName = 'h-20',
  children,
}: {
  query: ListQuery<T>
  empty: string
  loadError?: string
  skeletonClassName?: string
  children: (items: T[]) => ReactNode
}) {
  const retry = (
    <Button variant="outline" className="min-h-11 self-start" onClick={() => void query.refetch()}>
      {strings.common.retry}
    </Button>
  )
  if (query.data === undefined && query.isPending) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <Skeleton className={cn('w-full', skeletonClassName)} />
        <Skeleton className={cn('w-full', skeletonClassName)} />
      </div>
    )
  }
  if (query.data === undefined) {
    return (
      <div className="flex flex-col gap-3">
        <p role="alert" className="text-muted-foreground">
          {loadError}
        </p>
        {retry}
      </div>
    )
  }
  return (
    <>
      {query.isError && (
        <div className="flex flex-col gap-2">
          <p role="alert" className="text-sm text-destructive">
            {strings.common.staleError}
          </p>
          {retry}
        </div>
      )}
      {query.data.length === 0 ? (
        <p className="text-muted-foreground">{empty}</p>
      ) : (
        children(query.data)
      )}
    </>
  )
}
