import { Navigate } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { strings } from '@/i18n/strings'
import { AuthLayout } from './AuthLayout'
import { useLogout, useMe } from './useMe'

const POLL_MS = 30_000

export function PendingPage() {
  const me = useMe({ refetchInterval: POLL_MS })
  const logout = useLogout()

  if (me.data === null) return <Navigate to="/login" replace />
  if (me.data?.status === 'ACTIVE') return <Navigate to="/activists" replace />

  return (
    <AuthLayout>
      <Badge variant="outline" className="border-amber-500 bg-amber-50 text-amber-700">
        {strings.auth.pendingBadge}
      </Badge>
      <p>{strings.auth.pendingText}</p>
      <div className="flex w-full flex-col gap-2">
        <Button
          variant="outline"
          className="min-h-11 w-full"
          disabled={me.isFetching}
          onClick={() => void me.refetch()}
        >
          {strings.auth.checkAgain}
        </Button>
        <Button variant="ghost" className="min-h-11 w-full" disabled={logout.isPending} onClick={() => logout.mutate()}>
          {strings.auth.logout}
        </Button>
      </div>
    </AuthLayout>
  )
}
