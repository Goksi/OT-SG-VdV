import { Button } from '@/components/ui/button'
import { strings } from '@/i18n/strings'
import { useInstallPrompt } from './useInstallPrompt'

/** White card above the bottom nav (bottom-right on md+) offering to install the PWA. */
export function InstallBanner() {
  const { visible, canInstall, install, dismiss } = useInstallPrompt()
  if (!visible) return null

  return (
    <>
      {/* In-flow spacer so the fixed card never hides the end of the page on phones. */}
      <div aria-hidden className="h-24 md:hidden" />
      <aside
        className="fixed inset-x-3 bottom-[calc(3.5rem+env(safe-area-inset-bottom)+0.5rem)] z-30 rounded-lg border border-border bg-white p-3 shadow-md md:right-4 md:bottom-4 md:left-auto md:w-96"
      >
        <p className="text-sm">{canInstall ? strings.pwa.prompt : strings.pwa.iosHint}</p>
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="ghost" className="min-h-11" onClick={dismiss}>
            {strings.pwa.notNow}
          </Button>
          {canInstall && (
            <Button className="min-h-11" onClick={() => void install()}>
              {strings.pwa.install}
            </Button>
          )}
        </div>
      </aside>
    </>
  )
}
