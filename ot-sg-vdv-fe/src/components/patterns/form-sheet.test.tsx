import { render, screen } from '@testing-library/react'
import { FormFooter } from './form-sheet'

describe('FormFooter', () => {
  it('rendersCyrillicSaveButton', () => {
    const { rerender } = render(
      <form>
        <FormFooter serverError={null} pending={false} />
      </form>,
    )
    expect(screen.getByRole('button', { name: 'Сачувај' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    rerender(
      <form>
        <FormFooter serverError="x" pending={false} />
      </form>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('x')
  })
})
