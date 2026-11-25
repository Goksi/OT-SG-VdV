import { useEffect, useRef } from 'react'
import { Share } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { strings } from '@/i18n/strings'
import type { InstallScreenVariant } from './usePhoneInstallScreen'

const t = strings.pwa.screen

function stepsFor(variant: InstallScreenVariant): readonly string[] | null {
  switch (variant) {
    case 'ios-safari':
      return t.iosSafariSteps
    case 'ios-chrome':
      return t.iosChromeSteps
    case 'android-manual':
      return t.androidSteps
    default:
      return null
  }
}

export function PhoneInstallScreen({
  variant,
  onInstall,
  onDismiss,
}: {
  variant: InstallScreenVariant
  onInstall(): void
  onDismiss(): void
}) {
  const steps = stepsFor(variant)
  const isIos = variant === 'ios-safari' || variant === 'ios-chrome'
  const canInstall = variant === 'android-install'
  const titleRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-screen-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-background text-foreground"
    >
      <div className="mx-auto flex min-h-full max-w-sm flex-col gap-6 px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex flex-1 flex-col items-center gap-4 text-center">
          <img src="/pwa-192x192.png" alt="" width={96} height={96} className="size-24 rounded-2xl" />
          <h1 ref={titleRef} tabIndex={-1} id="install-screen-title" className="text-2xl font-semibold outline-none">
            {t.title}
          </h1>
          <p className="text-sm text-muted-foreground">{t.lead}</p>
          {steps === null ? (
            <p className="text-sm text-muted-foreground">{t.androidInstallLead}</p>
          ) : (
            <ol className="flex w-full flex-col gap-3 text-left">
              {steps.map((step, i) => (
                <li
                  key={step}
                  className="flex items-start gap-3 rounded-xl border bg-card p-3 text-sm shadow-xs"
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                    {i + 1}
                  </span>
                  <span>
                    {i === 0 && isIos && <Share aria-hidden="true" className="mr-1 inline size-4 align-text-bottom" />}
                    {step}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="flex flex-col gap-2">
          {canInstall && (
            <Button className="min-h-11 w-full" onClick={onInstall}>
              {strings.pwa.install}
            </Button>
          )}
          <Button
            variant={canInstall ? 'ghost' : 'default'}
            className="min-h-11 w-full"
            onClick={onDismiss}
          >
            {canInstall ? strings.pwa.notNow : t.continueInBrowser}
          </Button>
        </div>
      </div>
    </div>
  )
}
