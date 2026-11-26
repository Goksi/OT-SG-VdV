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
    for (const name of ['Тип', 'Пол', 'Прошао обуку', 'WA заједница']) {
      expect(screen.getByRole('radiogroup', { name })).toBeInTheDocument()
    }
    expect(screen.getByRole('combobox', { name: 'Акредитација' })).toHaveTextContent('Свеједно')
    expect(radios('Прошао обуку').map((r) => r.textContent)).toEqual(['Свеједно', 'Да', 'Не'])
    expect(radios('Тип').map((r) => r.textContent)).toEqual(['Сви', 'Студент', 'Грађанин'])
  })

  it('accreditationOptionsInOrder', async () => {
    setup()
    await userEvent.click(screen.getByRole('combobox', { name: 'Акредитација' }))
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Свеједно',
      'Није наручена',
      'Наручена',
      'Направљена',
      'Код активисте',
    ])
  })

  it('reflectsCurrentFilter', () => {
    setup({ trainingCompleted: false, gender: 'MALE', accreditation: 'MADE' })
    expect(screen.getByRole('combobox', { name: 'Акредитација' })).toHaveTextContent('Направљена')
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
    const { onChange } = setup({ accreditation: 'GIVEN', type: 'STUDENT' })
    await user.click(screen.getByRole('combobox', { name: 'Акредитација' }))
    await user.click(screen.getByRole('option', { name: 'Наручена' }))
    expect(onChange).toHaveBeenLastCalledWith('accreditation', 'ORDERED')
    await user.click(screen.getByRole('combobox', { name: 'Акредитација' }))
    await user.click(screen.getByRole('option', { name: 'Свеједно' }))
    expect(onChange).toHaveBeenLastCalledWith('accreditation', null)
    await click('Тип', 'Сви')
    expect(onChange).toHaveBeenLastCalledWith('type', null)
  })
})
