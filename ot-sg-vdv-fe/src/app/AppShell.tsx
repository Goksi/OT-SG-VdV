import { LogOut } from 'lucide-react'
import { Outlet } from 'react-router'
import logo from '@/assets/ssg-logo-white.png'
import { Button } from '@/components/ui/button'
import { useLogout } from '@/features/auth/useMe'
import { InstallBanner } from '@/features/pwa/InstallBanner'
import { strings } from '@/i18n/strings'
import { BottomNav } from './BottomNav'
import { HeaderMenu } from './HeaderMenu'

/** Red sticky header, page content, bottom nav (left sidebar on md+). */
export function AppShell() {
  const logout = useLogout()
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 bg-primary pt-[env(safe-area-inset-top)] text-primary-foreground">
        <div className="flex h-14 items-center gap-3 px-4">
          <img src={logo} width={32} height={32} alt={strings.app.logoAlt} className="size-8 object-contain" />
          <span className="min-w-0 flex-1 truncate text-lg font-semibold">{strings.app.name}</span>
          <HeaderMenu />
          <Button
            variant="ghost"
            size="icon"
            className="min-h-11 min-w-11 text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
            aria-label={strings.auth.logout}
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            <LogOut />
          </Button>
        </div>
      </header>
      <BottomNav />
      <div className="pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-8 md:pl-56">
        <Outlet />
        <InstallBanner />
      </div>
    </div>
  )
}

/** Standard page body: centered column with the screen title. */
export function Page({ title, wide = false, children }: { title: string; wide?: boolean; children?: React.ReactNode }) {
  return (
    <main className={`mx-auto flex flex-col gap-4 px-4 pt-4 ${wide ? 'max-w-5xl' : 'max-w-3xl'}`}>
      <h2 className="text-2xl font-semibold">{title}</h2>
      {children}
    </main>
  )
}
