import { useEffect, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Navigate, Outlet } from 'react-router'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { signOutLocally, useIsAdmin, useMe } from '@/features/auth/useMe'
import { PhoneInstallScreen } from '@/features/pwa/PhoneInstallScreen'
import { usePhoneInstallScreen } from '@/features/pwa/usePhoneInstallScreen'
import { strings } from '@/i18n/strings'
import { onUnauthorized } from '@/lib/api'

/** Root route element: any 401 from any API call signs the user out locally (contract §C3). */
export function SessionRoot() {
  const queryClient = useQueryClient()
  const { variant, install, dismiss } = usePhoneInstallScreen()
  useEffect(() => {
    onUnauthorized((code) => signOutLocally(queryClient, code))
    return () => onUnauthorized(null)
  }, [queryClient])
  if (variant !== null) {
    return <PhoneInstallScreen variant={variant} onInstall={() => void install()} onDismiss={dismiss} />
  }
  return <Outlet />
}

/** Only ACTIVE users get past this; anonymous → /login, PENDING → /pending. */
export function RequireActive({ children }: { children: ReactNode }) {
  const me = useMe()
  if (me.data === undefined) {
    if (me.isError) {
      return (
        <main className="mx-auto flex max-w-sm flex-col gap-3 px-4 pt-16">
          <p role="alert" className="text-muted-foreground">
            {strings.common.loadError}
          </p>
          <Button variant="outline" className="min-h-11 self-start" onClick={() => void me.refetch()}>
            {strings.common.retry}
          </Button>
        </main>
      )
    }
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 pt-16" aria-busy="true">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-20 w-full" />
      </div>
    )
  }
  if (me.data === null) return <Navigate to="/login" replace />
  if (me.data.status === 'PENDING') return <Navigate to="/pending" replace />
  return <>{children}</>
}

/** Hides admin-only pages from coordinators (the backend enforces it anyway). */
export function RequireAdmin({ children }: { children: ReactNode }) {
  return useIsAdmin() ? <>{children}</> : <Navigate to="/aktivisti" replace />
}
