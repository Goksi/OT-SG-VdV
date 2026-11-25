import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { detectPhone, isStandalone } from './device'
import { clearInstallPrompt, getInstallPrompt, subscribeInstallPrompt } from './installPromptStore'

export type InstallScreenVariant = 'android-install' | 'android-manual' | 'ios-safari' | 'ios-chrome'

export const SCREEN_DISMISS_KEY = 'vdv.installScreenDismissed'

function readDismissed(): boolean {
  try {
    return sessionStorage.getItem(SCREEN_DISMISS_KEY) === '1'
  } catch {
    return false // blocked storage
  }
}

export function usePhoneInstallScreen(): {
  variant: InstallScreenVariant | null
  install(): Promise<void>
  dismiss(): void
} {
  const deferred = useSyncExternalStore(subscribeInstallPrompt, getInstallPrompt)
  const [phone] = useState(() => detectPhone())
  const [standalone] = useState(isStandalone)
  const [dismissed, setDismissed] = useState(readDismissed)

  const dismiss = useCallback(() => {
    setDismissed(true)
    try {
      sessionStorage.setItem(SCREEN_DISMISS_KEY, '1')
    } catch {
      // Not persisted; hidden for this page load only.
    }
  }, [])

  const install = useCallback(async () => {
    if (!deferred) return
    try {
      await deferred.prompt()
    } catch {
      // A rejected prompt (e.g. InvalidStateError) must not surface as an unhandled rejection.
    } finally {
      clearInstallPrompt() // the browser allows one prompt per event
      dismiss()
    }
  }, [deferred, dismiss])

  useEffect(() => {
    window.addEventListener('appinstalled', dismiss)
    return () => window.removeEventListener('appinstalled', dismiss)
  }, [dismiss])

  let variant: InstallScreenVariant | null = null
  if (phone && !standalone && !dismissed) {
    variant = phone === 'android' ? (deferred ? 'android-install' : 'android-manual') : phone
  }
  return { variant, install, dismiss }
}
