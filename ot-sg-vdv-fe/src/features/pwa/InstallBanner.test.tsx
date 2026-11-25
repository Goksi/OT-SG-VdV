import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { InstallBanner } from './InstallBanner'
import { resetInstallPromptCapture, startInstallPromptCapture } from './installPromptStore'

const DISMISS_KEY = 'vdv.installDismissed'

function fireInstallPrompt() {
  const prompt = vi.fn().mockResolvedValue(undefined)
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt,
    userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
  })
  act(() => {
    window.dispatchEvent(event)
  })
  return prompt
}

function mockStandalone() {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('standalone'), media: query }))
}

describe('InstallBanner', () => {
  beforeEach(() => {
    localStorage.clear()
    startInstallPromptCapture()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    resetInstallPromptCapture()
  })

  it('showsInstallOnBeforeInstallPrompt', async () => {
    render(<InstallBanner />)
    expect(screen.queryByText('Инсталирајте апликацију за бржи приступ.')).not.toBeInTheDocument()

    const prompt = fireInstallPrompt()

    expect(await screen.findByText('Инсталирајте апликацију за бржи приступ.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Инсталирај' }))
    expect(prompt).toHaveBeenCalledTimes(1)
  })

  it('keepsPromptFiredBeforeBannerMounts', async () => {
    const prompt = fireInstallPrompt()

    render(<InstallBanner />)

    await userEvent.click(screen.getByRole('button', { name: 'Инсталирај' }))
    expect(prompt).toHaveBeenCalledTimes(1)
  })

  it('hiddenInStandalone', () => {
    mockStandalone()
    render(<InstallBanner />)
    fireInstallPrompt()

    expect(screen.queryByRole('button', { name: 'Инсталирај' })).not.toBeInTheDocument()
  })

  it('dismissPersists', async () => {
    const { unmount } = render(<InstallBanner />)
    fireInstallPrompt()
    await userEvent.click(await screen.findByRole('button', { name: 'Не сада' }))

    expect(screen.queryByRole('button', { name: 'Инсталирај' })).not.toBeInTheDocument()
    expect(localStorage.getItem(DISMISS_KEY)).toBe('1')

    unmount()
    render(<InstallBanner />)
    fireInstallPrompt()
    expect(screen.queryByRole('button', { name: 'Инсталирај' })).not.toBeInTheDocument()
  })

  it('iosShowsHint', () => {
    vi.stubGlobal('navigator', {
      ...window.navigator,
      userAgent:
        'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    })
    render(<InstallBanner />)

    expect(screen.getByText('Додирните Подели, па „Додај на почетни екран“.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Инсталирај' })).not.toBeInTheDocument()
  })

  it('hiddenOnPhones', () => {
    vi.stubGlobal('navigator', {
      ...window.navigator,
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    })
    render(<InstallBanner />)
    fireInstallPrompt()

    expect(screen.queryByRole('button', { name: 'Инсталирај' })).not.toBeInTheDocument()
  })

  it('storageFailureDoesNotCrash', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    render(<InstallBanner />)
    fireInstallPrompt()

    await userEvent.click(await screen.findByRole('button', { name: 'Не сада' }))
    expect(screen.queryByRole('button', { name: 'Инсталирај' })).not.toBeInTheDocument()
  })
})
