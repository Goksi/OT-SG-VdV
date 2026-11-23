const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
const POLL_MS = 100
const GIVE_UP_MS = 10_000

/**
 * Renders the Google Identity Services button into `el` once the async GIS script (index.html) has loaded.
 * Calls `onUnavailable` if there is no client id or the script never loads. Returns a cancel function.
 */
export function renderGoogleButton(
  el: HTMLElement,
  onCredential: (credential: string) => void,
  onUnavailable: () => void = () => {},
): () => void {
  if (!CLIENT_ID) {
    onUnavailable()
    return () => {}
  }
  const started = Date.now()
  let timer: ReturnType<typeof setTimeout> | undefined

  const tryRender = () => {
    const gis = window.google?.accounts.id
    if (!gis) {
      if (Date.now() - started > GIVE_UP_MS) onUnavailable()
      else timer = setTimeout(tryRender, POLL_MS)
      return
    }
    gis.initialize({ client_id: CLIENT_ID, callback: (r) => onCredential(r.credential), ux_mode: 'popup' })
    gis.renderButton(el, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'signin_with',
      shape: 'pill',
      locale: 'sr',
      width: Math.min(400, Math.max(200, el.clientWidth || 320)),
    })
  }
  tryRender()
  return () => clearTimeout(timer)
}
