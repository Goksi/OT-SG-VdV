import type { ReactNode } from 'react'
import logo from '@/assets/ssg-logo-red.png'
import { strings } from '@/i18n/strings'

/** Cream standalone screen (login, pending): red logo, app name, organisation, then the page's own content. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-[max(2rem,env(safe-area-inset-top))]">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 text-center">
        <img src={logo} width={96} height={96} alt={strings.app.logoAlt} className="size-24 object-contain" />
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">{strings.app.name}</h1>
          <p className="text-muted-foreground">{strings.app.org}</p>
        </div>
        {children}
      </div>
    </main>
  )
}
