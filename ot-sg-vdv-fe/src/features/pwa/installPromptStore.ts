/** Chromium's install prompt event; not in lib.dom. */
export type BeforeInstallPromptEvent = Event & { prompt(): Promise<void> }

// Chromium fires `beforeinstallprompt` once, shortly after load, so it is captured at app start (main.tsx) and kept
// here; the sign-in and pending pages are outside AppShell and would otherwise make the banner miss it.
let deferred: BeforeInstallPromptEvent | null = null
let started = false
const listeners = new Set<() => void>()

function set(event: BeforeInstallPromptEvent | null) {
  deferred = event
  listeners.forEach((l) => l())
}

function onPrompt(e: Event) {
  e.preventDefault()
  set(e as BeforeInstallPromptEvent)
}

function onInstalled() {
  set(null)
}

/** Idempotent; call once before rendering. */
export function startInstallPromptCapture() {
  if (started) return
  started = true
  window.addEventListener('beforeinstallprompt', onPrompt)
  window.addEventListener('appinstalled', onInstalled)
}

export function getInstallPrompt() {
  return deferred
}

export function clearInstallPrompt() {
  set(null)
}

export function subscribeInstallPrompt(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Test helper: stop capturing and forget any stored event. */
export function resetInstallPromptCapture() {
  window.removeEventListener('beforeinstallprompt', onPrompt)
  window.removeEventListener('appinstalled', onInstalled)
  started = false
  deferred = null
}
