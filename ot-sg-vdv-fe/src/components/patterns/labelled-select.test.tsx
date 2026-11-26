import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LabelledSelect } from './labelled-select'

describe('LabelledSelect', () => {
  it('namedComboboxShowsValueAndEmitsChoice', async () => {
    const onChange = vi.fn()
    render(
      <LabelledSelect
        label="Акредитација"
        value="B"
        options={[
          { value: 'A', label: 'A-label' },
          { value: 'B', label: 'B-label' },
          { value: 'C', label: 'C-label' },
        ]}
        onChange={onChange}
      />,
    )
    const combobox = screen.getByRole('combobox', { name: 'Акредитација' })
    expect(combobox).toHaveTextContent('B-label')
    await userEvent.click(combobox)
    await userEvent.click(screen.getByRole('option', { name: 'C-label' }))
    expect(onChange).toHaveBeenLastCalledWith('C')
  })
})
