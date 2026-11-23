import { act, render, screen } from '@testing-library/react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from './dialog'
import { Toaster } from './sonner'

// The plan's Latin-diacritics grep can't see plain-ASCII English, so these pin the built-in labels.
describe('built-in component labels are Cyrillic', () => {
  it('dialogFooterCloseButtonIsCyrillic', () => {
    render(
      <Dialog open>
        <DialogContent showCloseButton={false}>
          <DialogTitle>Наслов</DialogTitle>
          <DialogDescription>Опис</DialogDescription>
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>,
    )
    expect(screen.getByRole('button', { name: 'Затвори' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
  })

  it('toasterLabelsAreCyrillic', async () => {
    render(<Toaster closeButton />)
    await act(async () => {
      toast('Сачувано')
    })
    expect(screen.getByRole('region', { name: /^Обавештења/ })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Затвори обавештење' })).toBeInTheDocument()
  })
})
