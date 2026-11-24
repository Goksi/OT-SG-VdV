import { useCallback, useEffect, useState } from 'react'

const DISMISS_KEY = 'vdv.installDismissed'

/** Chromium's install prompt event; not in lib.dom. */
type BeforeInstallPromptEvent = Event & { prompt(): Promise<void> }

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
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [dismissed, setDismissed] = useState(readDismissed)
  const [standalone] = useState(isStandalone)
  const [ios] = useState(() => !isStandalone() && detectIos())

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => setDeferred(null)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const install = useCallback(async () => {
    if (!deferred) return
    await deferred.prompt()
    setDeferred(null) // the browser allows one prompt per event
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
