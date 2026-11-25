export type PhoneKind = 'ios-safari' | 'ios-chrome' | 'android'

/** Phones only: iPads, Android tablets and desktops return null. */
export function detectPhone(nav: Pick<Navigator, 'userAgent'> = navigator): PhoneKind | null {
  const ua = nav.userAgent
  if (/iPhone|iPod/.test(ua)) return /CriOS/.test(ua) ? 'ios-chrome' : 'ios-safari'
  if (/Android/.test(ua) && /Mobile/.test(ua)) return 'android'
  return null
}

export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}
