import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ActivistFilter } from './api'
import { ActivistFilterControls } from './ActivistFilterControls'

function setup(filter: ActivistFilter = {}) {
  const onChange = vi.fn()
  const { unmount } = render(<ActivistFilterControls filter={filter} onChange={onChange} />)
  return { onChange, unmount }
}

const radios = (group: string) =>
  within(screen.getByRole('radiogroup', { name: group })).getAllByRole('radio')

describe('ActivistFilterControls', () => {
  it('controlsAreNamedRadioGroups', () => {
    setup()
    for (const name of ['Тип', 'Пол', 'Прошао обуку', 'Акредитација направљена', 'Акредитација дата', 'WA заједница']) {
      expect(screen.getByRole('radiogroup', { name })).toBeInTheDocument()
    }
    expect(radios('Прошао обуку').map((r) => r.textContent)).toEqual(['Свеједно', 'Да', 'Не'])
    expect(radios('Тип').map((r) => r.textContent)).toEqual(['Сви', 'Студент', 'Грађанин'])
  })

  it('reflectsCurrentFilter', () => {
    setup({ trainingCompleted: false, gender: 'MALE' })
    const checked = (group: string, label: string) =>
      within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name: label })
    expect(checked('Прошао обуку', 'Не')).toHaveAttribute('aria-checked', 'true')
    expect(checked('Пол', 'Мушко')).toHaveAttribute('aria-checked', 'true')
    expect(checked('WA заједница', 'Свеједно')).toHaveAttribute('aria-checked', 'true')
  })

  it('emitsTrueFalseAndClear', async () => {
    const user = userEvent.setup()
    const click = async (group: string, label: string) =>
      user.click(within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name: label }))

    const first = setup()
    await click('WA заједница', 'Да')
    expect(first.onChange).toHaveBeenLastCalledWith('whatsappJoined', 'true')
    await click('Тип', 'Студент')
    expect(first.onChange).toHaveBeenLastCalledWith('type', 'STUDENT')

    first.unmount()
    const { onChange } = setup({ accreditationGiven: true, type: 'STUDENT' })
    await click('Акредитација дата', 'Не')
    expect(onChange).toHaveBeenLastCalledWith('accreditationGiven', 'false')
    await click('Акредитација дата', 'Свеједно')
    expect(onChange).toHaveBeenLastCalledWith('accreditationGiven', null)
    await click('Тип', 'Сви')
    expect(onChange).toHaveBeenLastCalledWith('type', null)
  })
})
