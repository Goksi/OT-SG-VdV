import { CalendarDays, History, IdCard, ShieldCheck, Users, type LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router'
import { useIsAdmin } from '@/features/auth/useMe'
import { usePendingUserCount } from '@/features/users/api'
import { strings } from '@/i18n/strings'
import { cn } from '@/lib/utils'

type Item = { to: string; label: string; icon: LucideIcon; count?: number }

/** White bottom nav on phones; the same list becomes a left sidebar from `md` up. */
export function BottomNav() {
  const isAdmin = useIsAdmin()
  const pending = usePendingUserCount(isAdmin)

  const items: Item[] = [
    { to: '/aktivisti', label: strings.nav.activists, icon: Users },
    { to: '/akcije', label: strings.nav.actions, icon: CalendarDays },
    { to: '/akreditacije', label: strings.nav.accreditations, icon: IdCard },
    ...(isAdmin
      ? [
          { to: '/eksporti', label: strings.nav.exports, icon: History },
          { to: '/korisnici', label: strings.nav.users, icon: ShieldCheck, count: pending },
        ]
      : []),
  ]

  return (
    <nav
      aria-label={strings.nav.label}
      className={cn(
        'fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white pb-[env(safe-area-inset-bottom)]',
        'md:top-[calc(3.5rem+env(safe-area-inset-top))] md:right-auto md:w-56 md:border-t-0 md:border-r md:pb-0',
      )}
    >
      <ul className="flex md:flex-col md:gap-1 md:p-2">
        {items.map(({ to, label, icon: Icon, count = 0 }) => (
          <li key={to} className="flex-1 md:flex-none">
            <NavLink
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex min-h-14 min-w-11 flex-col items-center justify-center gap-0.5 text-xs',
                  'md:min-h-11 md:flex-row md:justify-start md:gap-3 md:rounded-md md:px-3 md:text-sm',
                  'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                  isActive ? 'font-semibold text-primary md:bg-accent' : 'text-secondary',
                )
              }
            >
              <span className="relative">
                <Icon className="size-5" aria-hidden />
                {count > 0 && (
                  <span
                    className="absolute -top-2 left-3 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] leading-4 text-primary-foreground"
                    aria-label={strings.nav.pendingCount(count)}
                  >
                    {count > 99 ? '99+' : count}
                  </span>
                )}
              </span>
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
