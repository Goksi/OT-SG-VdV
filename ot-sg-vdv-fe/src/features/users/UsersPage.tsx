import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Page } from '@/app/AppShell'
import { filterChip } from '@/components/patterns/chips'
import { ConfirmDialog } from '@/components/patterns/confirm-dialog'
import { ListState } from '@/components/patterns/list-state'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { useMe } from '@/features/auth/useMe'
import { strings } from '@/i18n/strings'
import { errorMessage } from '@/lib/api'
import type { UserResponse, UserStatus } from '@/types/api'
import { useUserAction, useUsers, type UserAction } from './api'

const FILTERS: (UserStatus | 'ALL')[] = ['ALL', 'PENDING', 'ACTIVE', 'SUSPENDED']

function parseStatus(value: string | null): UserStatus | undefined {
  return value === 'PENDING' || value === 'ACTIVE' || value === 'SUSPENDED' ? value : undefined
}

/** Which transitions a row offers (contract §C4.2): admins are never suspended, and nobody acts on their own row. */
function actionsFor(user: UserResponse, ownId: number | undefined): UserAction[] {
  if (user.id === ownId) return []
  if (user.status === 'PENDING') return ['approve', 'reject']
  if (user.status === 'SUSPENDED') return ['reactivate']
  if (user.role === 'COORDINATOR') return ['promote', 'suspend']
  return []
}

export function UsersPage() {
  const [params, setParams] = useSearchParams()
  const status = parseStatus(params.get('status'))
  const query = useUsers(status)
  const { data: me } = useMe()
  const mutation = useUserAction()
  const [toSuspend, setToSuspend] = useState<UserResponse | null>(null)

  const run = (user: UserResponse, action: UserAction) =>
    mutation.mutate(
      { id: user.id, action },
      {
        onSuccess: () => {
          toast.success(strings.users.done[action])
          setToSuspend(null)
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    )

  const setFilter = (f: UserStatus | 'ALL') =>
    setParams(
      (p) => {
        if (f === 'ALL') p.delete('status')
        else p.set('status', f)
        return p
      },
      { replace: true },
    )

  return (
    <Page title={strings.users.title}>
      <div role="group" aria-label={strings.users.filterLabel} className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1">
        {FILTERS.map((f) => {
          const on = (status ?? 'ALL') === f
          return (
            <button key={f} type="button" className={filterChip(on)} aria-pressed={on} onClick={() => setFilter(f)}>
              {strings.users.filters[f]}
            </button>
          )
        })}
      </div>

      <ListState query={query} empty={strings.users.empty}>
        {(users) => (
          <ul className="flex flex-col gap-3">
            {users.map((user) => (
              <UserRow
                key={user.id}
                user={user}
                actions={actionsFor(user, me?.id)}
                busy={mutation.isPending && mutation.variables?.id === user.id}
                onAction={(action) => (action === 'suspend' ? setToSuspend(user) : run(user, action))}
              />
            ))}
          </ul>
        )}
      </ListState>

      <ConfirmDialog
        open={toSuspend !== null}
        onOpenChange={(open) => !open && setToSuspend(null)}
        title={strings.users.confirmSuspendTitle}
        description={toSuspend ? strings.users.confirmSuspendText(toSuspend.displayName) : ''}
        confirmLabel={strings.users.suspend}
        destructive
        pending={mutation.isPending}
        onConfirm={() => toSuspend && run(toSuspend, 'suspend')}
      />
    </Page>
  )
}

const DESTRUCTIVE_OUTLINE = 'border-destructive text-destructive hover:text-destructive'

function UserRow({
  user,
  actions,
  busy,
  onAction,
}: {
  user: UserResponse
  actions: UserAction[]
  busy: boolean
  onAction: (action: UserAction) => void
}) {
  return (
    <li aria-label={user.displayName}>
      <Card className="gap-3 py-4">
        <CardContent className="flex flex-col gap-1.5 px-4 text-sm">
          <h3 className="text-base font-semibold break-words">{user.displayName}</h3>
          <p className="break-all text-muted-foreground">{user.email}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Badge variant="outline">{strings.users.roles[user.role]}</Badge>
            {user.status === 'PENDING' && (
              <Badge variant="outline" className="border-amber-500 bg-amber-50 text-amber-700">
                {strings.users.pendingBadge}
              </Badge>
            )}
            {user.status === 'SUSPENDED' && (
              <Badge variant="outline" className="border-destructive text-destructive">
                {strings.users.suspendedBadge}
              </Badge>
            )}
          </div>
        </CardContent>
        {actions.length > 0 && (
          <CardFooter className="flex flex-col gap-2 px-4 sm:flex-row">
            {actions.map((action) => (
              <Button
                key={action}
                variant={action === 'approve' ? 'default' : 'outline'}
                className={`min-h-11 w-full sm:w-auto ${action === 'reject' || action === 'suspend' ? DESTRUCTIVE_OUTLINE : ''}`}
                disabled={busy}
                onClick={() => onAction(action)}
              >
                {strings.users[action]}
              </Button>
            ))}
          </CardFooter>
        )}
      </Card>
    </li>
  )
}
