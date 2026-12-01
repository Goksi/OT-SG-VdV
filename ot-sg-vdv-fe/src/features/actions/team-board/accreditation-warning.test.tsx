import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AccreditationLegend, AccreditationWarningIcon, accreditationWarning } from './accreditation-warning'

it.each([
  ['NOT_ORDERED', 'red'],
  ['ORDERED', null],
  ['MADE', 'yellow'],
  ['GIVEN', null],
] as const)('accreditationWarning(%s) is %s', (accreditation, expected) => {
  expect(accreditationWarning({ accreditation })).toBe(expected)
})

it.each([
  ['red', 'Акредитација није наручена'],
  ['yellow', 'Понети акредитацију'],
] as const)('%s icon has label and hover text', async (level, text) => {
  render(<AccreditationWarningIcon level={level} />)
  const icon = screen.getByRole('img', { name: text })
  await userEvent.hover(icon)
  expect(await screen.findByRole('tooltip')).toHaveTextContent(text)
})

it('legend lists both meanings', () => {
  render(<AccreditationLegend />)
  expect(screen.getByRole('list', { name: 'Значење ознака акредитације' })).toBeInTheDocument()
  expect(screen.getByText('Акредитација није наручена')).toBeInTheDocument()
  expect(screen.getByText('Понети акредитацију')).toBeInTheDocument()
})
