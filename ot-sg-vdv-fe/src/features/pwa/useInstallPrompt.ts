import { useCallback, useState, useSyncExternalStore } from 'react'
import { clearInstallPrompt, getInstallPrompt, subscribeInstallPrompt } from './installPromptStore'

const DISMISS_KEY = 'vdv.installDismissed'

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false // private mode / blocked storage
  }
}

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

/** iPhone/iPad; iPadOS 13+ reports itself as a touch-capable Mac. */
function detectIos(): boolean {
  const { userAgent, platform, maxTouchPoints } = navigator
  return /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1)
}

export function useInstallPrompt(): {
  visible: boolean
  canInstall: boolean
  isIos: boolean
  install(): Promise<void>
  dismiss(): void
} {
  const deferred = useSyncExternalStore(subscribeInstallPrompt, getInstallPrompt)
  const [dismissed, setDismissed] = useState(readDismissed)
  const [standalone] = useState(isStandalone)
  const [ios] = useState(() => !isStandalone() && detectIos())

  const install = useCallback(async () => {
    if (!deferred) return
    await deferred.prompt()
    clearInstallPrompt() // the browser allows one prompt per event
  }, [deferred])

  const dismiss = useCallback(() => {
    setDismissed(true)
    try {
      localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // Not persisted; hidden for this visit only.
    }
  }, [])

  const canInstall = deferred !== null
  return { visible: !standalone && !dismissed && (canInstall || ios), canInstall, isIos: ios, install, dismiss }
}
