import { act, renderHook } from '@testing-library/react'
import { getInstallPrompt, resetInstallPromptCapture, startInstallPromptCapture } from './installPromptStore'
import { SCREEN_DISMISS_KEY, usePhoneInstallScreen } from './usePhoneInstallScreen'

const UA = {
  desktop: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  iosSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  iosChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.0.0 Mobile/15E148 Safari/604.1',
  android:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
}

function stubUa(userAgent: string) {
  vi.stubGlobal('navigator', { ...window.navigator, userAgent })
}

function fireInstallPrompt(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const prompt = vi.fn().mockResolvedValue(undefined)
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt,
    userChoice: Promise.resolve({ outcome, platform: 'web' }),
  })
  act(() => {
    window.dispatchEvent(event)
  })
  return prompt
}

function mockStandalone() {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('standalone'), media: query }))
}

describe('usePhoneInstallScreen', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    startInstallPromptCapture()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    resetInstallPromptCapture()
  })

  it('nullOnDesktop', () => {
    stubUa(UA.desktop)
    const { result } = renderHook(() => usePhoneInstallScreen())
    expect(result.current.variant).toBeNull()
  })

  it('iosSafariVariant', () => {
    stubUa(UA.iosSafari)
    const { result } = renderHook(() => usePhoneInstallScreen())
    expect(result.current.variant).toBe('ios-safari')
  })

  it('iosChromeVariant', () => {
    stubUa(UA.iosChrome)
    const { result } = renderHook(() => usePhoneInstallScreen())
    expect(result.current.variant).toBe('ios-chrome')
  })

  it('androidManualWithoutPrompt', () => {
    stubUa(UA.android)
    const { result } = renderHook(() => usePhoneInstallScreen())
    expect(result.current.variant).toBe('android-manual')
  })

  it('androidSwapsToInstallWhenPromptArrives', () => {
    stubUa(UA.android)
    const { result } = renderHook(() => usePhoneInstallScreen())
    fireInstallPrompt()
    expect(result.current.variant).toBe('android-install')
  })

  it('hiddenInStandalone', () => {
    stubUa(UA.android)
    mockStandalone()
    const { result } = renderHook(() => usePhoneInstallScreen())
    fireInstallPrompt()
    expect(result.current.variant).toBeNull()
  })

  it('dismissHidesForSession', () => {
    stubUa(UA.android)
    const { result } = renderHook(() => usePhoneInstallScreen())
    act(() => result.current.dismiss())
    expect(result.current.variant).toBeNull()
    expect(sessionStorage.getItem(SCREEN_DISMISS_KEY)).toBe('1')

    const second = renderHook(() => usePhoneInstallScreen())
    expect(second.result.current.variant).toBeNull()
  })

  it('oldBannerDismissIgnored', () => {
    stubUa(UA.android)
    localStorage.setItem('vdv.installDismissed', '1')
    const { result } = renderHook(() => usePhoneInstallScreen())
    expect(result.current.variant).toBe('android-manual')
  })

  it('installClosesScreenEvenIfDeclined', async () => {
    stubUa(UA.android)
    const prompt = fireInstallPrompt('dismissed')
    const { result } = renderHook(() => usePhoneInstallScreen())
    expect(result.current.variant).toBe('android-install')

    await act(() => result.current.install())

    expect(prompt).toHaveBeenCalledTimes(1)
    expect(result.current.variant).toBeNull()
    expect(getInstallPrompt()).toBeNull()
  })

  it('appinstalledClosesScreen', () => {
    stubUa(UA.android)
    const { result } = renderHook(() => usePhoneInstallScreen())
    fireInstallPrompt()
    expect(result.current.variant).toBe('android-install')

    act(() => {
      window.dispatchEvent(new Event('appinstalled'))
    })
    expect(result.current.variant).toBeNull()
  })

  it('installClosesScreenWhenPromptRejects', async () => {
    stubUa(UA.android)
    const prompt = vi.fn().mockRejectedValue(new Error('InvalidStateError'))
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'dismissed', platform: 'web' }),
    })
    act(() => {
      window.dispatchEvent(event)
    })
    const { result } = renderHook(() => usePhoneInstallScreen())
    expect(result.current.variant).toBe('android-install')

    await act(() => result.current.install())

    expect(prompt).toHaveBeenCalledTimes(1)
    expect(result.current.variant).toBeNull()
  })

  it('storageFailureDoesNotCrash', () => {
    stubUa(UA.android)
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const { result } = renderHook(() => usePhoneInstallScreen())
    expect(result.current.variant).toBe('android-manual')

    act(() => result.current.dismiss())
    expect(result.current.variant).toBeNull()
  })
})
