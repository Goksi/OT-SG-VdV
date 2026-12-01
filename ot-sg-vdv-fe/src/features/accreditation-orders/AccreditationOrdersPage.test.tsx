import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { queryKeys } from '@/lib/query-keys'
import { renderWithProviders } from '@/test/render'
import type { DraftEntry, MeResponse } from '@/types/api'
import { accreditationOrdersApi } from './api'
import { AccreditationOrdersPage } from './AccreditationOrdersPage'
import { formatOrderText } from './order-text'

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

const coordinator: MeResponse = { id: 1, email: 'k@example.com', displayName: 'К', role: 'COORDINATOR', status: 'ACTIVE' }

const ana: DraftEntry = { activistId: 1, firstName: 'Ана', lastName: 'Бабић', facultyOrProfession: 'ФОН', type: 'STUDENT' }
const zarko: DraftEntry = { activistId: 2, firstName: 'Жарко', lastName: 'Ћирић', facultyOrProfession: 'Лекар', type: 'CITIZEN' }

describe('AccreditationOrdersPage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('listsDraftRowsInServerOrder', async () => {
    vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([ana, zarko])
    renderWithProviders(<AccreditationOrdersPage />, { me: coordinator })
    const rows = await screen.findAllByRole('listitem')
    expect(rows.map((r) => r.getAttribute('aria-label'))).toEqual(['Ана Бабић', 'Жарко Ћирић'])
    expect(within(rows[0]).getByText('ФОН')).toBeInTheDocument()
    expect(within(rows[0]).getByText('Студент')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Лекар')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Грађанин')).toBeInTheDocument()
  })

  it('flagsRowWithoutFaculty', async () => {
    vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([
      { ...ana, facultyOrProfession: null },
      { ...zarko, facultyOrProfession: '  ' },
    ])
    renderWithProviders(<AccreditationOrdersPage />, { me: coordinator })
    expect(await screen.findAllByText('Без факултета/професије')).toHaveLength(2)
  })

  it('removeButtonCallsApi', async () => {
    vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([ana])
    const remove = vi.spyOn(accreditationOrdersApi, 'remove').mockResolvedValue(undefined as never)
    renderWithProviders(<AccreditationOrdersPage />, { me: coordinator })
    await userEvent.click(await screen.findByRole('button', { name: 'Уклони Ана Бабић' }))
    await vi.waitFor(() => expect(remove).toHaveBeenCalledWith(1))
  })

  it('emptyStateAndDisabledOrder', async () => {
    vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([])
    renderWithProviders(<AccreditationOrdersPage />, { me: coordinator })
    expect(await screen.findByText('Нема активиста за наручивање.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Наручи' })).toBeDisabled()
  })

  it('coordinatorCanOpenPage', async () => {
    vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValue([ana])
    renderWithProviders(<AccreditationOrdersPage />, { me: coordinator, route: '/akreditacije' })
    expect(await screen.findByRole('heading', { name: 'Наручивање акредитација' })).toBeInTheDocument()
    await screen.findByRole('listitem')
    expect(screen.getByRole('button', { name: 'Наручи' })).toBeEnabled()
  })

  describe('order flow', () => {
    const POPUP =
      'Акредитације за наручивање су копиране. Пошаљи овај списак Ћесли (tg: @onajcupavi) пре него што наставиш.'

    const setup = async (initial: DraftEntry[], fresh: DraftEntry[] = initial) => {
      const draft = vi.spyOn(accreditationOrdersApi, 'draft').mockResolvedValueOnce(initial).mockResolvedValue(fresh)
      const user = userEvent.setup()
      const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
      const { queryClient } = renderWithProviders(<AccreditationOrdersPage />, { me: coordinator })
      await screen.findAllByRole('listitem')
      return { user, write, draft, queryClient }
    }

    it('orderCopiesFreshDraft', async () => {
      const { user, write } = await setup([ana], [ana, zarko])
      await user.click(screen.getByRole('button', { name: 'Наручи' }))
      await vi.waitFor(() => expect(write).toHaveBeenCalledWith(formatOrderText([ana, zarko])))
    })

    it('missingFacultyBlocksAndListsAll', async () => {
      const a = { ...ana, facultyOrProfession: null }
      const b = { ...zarko, facultyOrProfession: '  ' }
      const c = { ...ana, activistId: 3, firstName: 'Пера', lastName: 'Перић' }
      const { user, write } = await setup([a, b, c])
      await user.click(screen.getByRole('button', { name: 'Наручи' }))
      const dialog = await screen.findByRole('dialog')
      expect(within(dialog).getByText('Наручивање није могуће')).toBeInTheDocument()
      expect(within(dialog).getByText('Ови активисти немају унет факултет/професију:')).toBeInTheDocument()
      expect(within(dialog).getByText('Ана Бабић')).toBeInTheDocument()
      expect(within(dialog).getByText('Жарко Ћирић')).toBeInTheDocument()
      expect(within(dialog).queryByText('Пера Перић')).not.toBeInTheDocument()
      expect(within(dialog).getAllByRole('button', { name: 'У реду' }).length).toBeGreaterThan(0)
      expect(write).not.toHaveBeenCalled()
    })

    it('afterCopyShowsPopupWithExactText', async () => {
      const { user } = await setup([ana])
      await user.click(screen.getByRole('button', { name: 'Наручи' }))
      const dialog = await screen.findByRole('dialog')
      expect(within(dialog).getByText('Списак је копиран')).toBeInTheDocument()
      expect(within(dialog).getByText(POPUP)).toBeInTheDocument()
    })

    it('poslatoOrdersExactlyCopiedIds', async () => {
      const { user, queryClient } = await setup([ana], [ana, zarko])
      const order = vi.spyOn(accreditationOrdersApi, 'order').mockResolvedValue([])
      await user.click(screen.getByRole('button', { name: 'Наручи' }))
      await screen.findByRole('button', { name: 'Послато' })
      act(() => queryClient.setQueryData(queryKeys.accreditationDraft, [zarko]))
      await user.click(await screen.findByRole('button', { name: 'Послато' }))
      await vi.waitFor(() => expect(order).toHaveBeenCalledWith([1, 2]))
      await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith('Акредитације су означене као наручене.'))
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })

    it('otkaziChangesNothing', async () => {
      const { user } = await setup([ana])
      const order = vi.spyOn(accreditationOrdersApi, 'order').mockResolvedValue([])
      await user.click(screen.getByRole('button', { name: 'Наручи' }))
      await user.click(await screen.findByRole('button', { name: 'Откажи' }))
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(order).not.toHaveBeenCalled()
    })

    it('clipboardFailureShowsToastNoPopup', async () => {
      const { user, write } = await setup([ana])
      write.mockRejectedValue(new Error('denied'))
      await user.click(screen.getByRole('button', { name: 'Наручи' }))
      await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith('Копирање није успело.'))
      expect(screen.queryByRole('button', { name: 'Послато' })).not.toBeInTheDocument()
    })

    it('orderFailureKeepsDialogOpen', async () => {
      const { user } = await setup([ana])
      const order = vi.spyOn(accreditationOrdersApi, 'order').mockRejectedValue(new Error('boom'))
      await user.click(screen.getByRole('button', { name: 'Наручи' }))
      await user.click(await screen.findByRole('button', { name: 'Послато' }))
      await vi.waitFor(() => expect(order).toHaveBeenCalled())
      await vi.waitFor(() => expect(toast.error).toHaveBeenCalled())
      expect(screen.getByRole('button', { name: 'Послато' })).toBeInTheDocument()
    })

    it('refetchErrorShowsLoadErrorToast', async () => {
      const { user, draft, write } = await setup([ana])
      draft.mockRejectedValue(new Error('net'))
      await user.click(screen.getByRole('button', { name: 'Наручи' }))
      await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith('Подаци се не могу учитати. Покушајте поново.'))
      expect(write).not.toHaveBeenCalled()
    })

    it('emptyFreshDraftShowsToastAndCopiesNothing', async () => {
      const { user, write } = await setup([ana], [])
      const order = vi.spyOn(accreditationOrdersApi, 'order').mockResolvedValue([])
      await user.click(screen.getByRole('button', { name: 'Наручи' }))
      await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith('Нема активиста за наручивање.'))
      expect(write).not.toHaveBeenCalled()
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(order).not.toHaveBeenCalled()
    })

    it('orderButtonDisabledWhileInFlight', async () => {
      const { user, write, draft } = await setup([ana])
      let release!: () => void
      draft.mockReturnValue(new Promise((resolve) => (release = () => resolve([ana]))))
      const button = screen.getByRole('button', { name: 'Наручи' })
      await user.click(button)
      await vi.waitFor(() => expect(button).toBeDisabled())
      await user.click(button)
      release()
      await screen.findByRole('button', { name: 'Послато' })
      expect(write).toHaveBeenCalledTimes(1)
      expect(draft).toHaveBeenCalledTimes(2)
    })
  })
})
