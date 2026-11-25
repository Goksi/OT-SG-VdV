import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PhoneInstallScreen } from './PhoneInstallScreen'

function setup(variant: Parameters<typeof PhoneInstallScreen>[0]['variant']) {
  const onInstall = vi.fn()
  const onDismiss = vi.fn()
  render(<PhoneInstallScreen variant={variant} onInstall={onInstall} onDismiss={onDismiss} />)
  return { onInstall, onDismiss }
}

describe('PhoneInstallScreen', () => {
  it('androidInstallButtons', async () => {
    const { onInstall, onDismiss } = setup('android-install')
    expect(screen.queryByRole('button', { name: 'Настави у претраживачу' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Инсталирај' }))
    expect(onInstall).toHaveBeenCalledOnce()
    await userEvent.click(screen.getByRole('button', { name: 'Не сада' }))
    expect(onDismiss).toHaveBeenCalledOnce()
  })

  it('androidManualShowsSteps', async () => {
    const { onDismiss } = setup('android-manual')
    expect(screen.getByText('Додирните мени ⋮ у горњем десном углу претраживача.')).toBeInTheDocument()
    expect(screen.getAllByRole('button')).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: 'Настави у претраживачу' }))
    expect(onDismiss).toHaveBeenCalledOnce()
  })

  it('iosSafariShowsSafariSteps', () => {
    setup('ios-safari')
    expect(screen.getByText('Скролујте и изаберите „Додај на почетни екран“.')).toBeInTheDocument()
    expect(screen.queryByText(/горе десно, поред адресе/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Настави у претраживачу' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Инсталирај' })).not.toBeInTheDocument()
  })

  it('iosChromeShowsChromeSteps', () => {
    setup('ios-chrome')
    expect(
      screen.getByText(/^Додирните дугме Подели \(квадрат са стрелицом нагоре\) горе десно/),
    ).toBeInTheDocument()
    expect(screen.queryByText(/на дну екрана/)).not.toBeInTheDocument()
  })

  it('focusesTitleOnMount', () => {
    setup('android-manual')
    expect(screen.getByRole('heading', { name: 'Инсталирајте апликацију' })).toHaveFocus()
  })

  it('isLabelledDialog', () => {
    setup('android-manual')
    expect(screen.getByRole('dialog', { name: 'Инсталирајте апликацију' })).toBeInTheDocument()
  })
})
