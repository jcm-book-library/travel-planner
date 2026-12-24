import { MemoryRouter } from 'react-router-dom'
import '@testing-library/jest-dom/vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'

const api = vi.hoisted(() => ({
  listMyNotes: vi.fn(),
  saveNote: vi.fn(),
  insertNote: vi.fn(),
  updateNote: vi.fn(),
  deleteNote: vi.fn(),
}))

vi.mock('../../src/lib/supabase', () => ({ isConfigured: true, supabase: {} }))
vi.mock('../../src/features/auth/useSession', () => ({
  useSession: () => ({ session: { user: { id: 'me' } }, loading: false }),
}))
vi.mock('../../src/features/notes/notesApi', () => api)

import NotesPage from '../../src/features/notes/NotesPage'
import type { Note } from '../../src/features/notes/types'

function note(over: Partial<Note>): Note {
  return {
    id: 'x',
    owner_id: 'me',
    shared_trip_id: null,
    title: 'x',
    kind: 'note',
    notes: null,
    url: null,
    tags: [],
    lat: null,
    lng: null,
    country_code: null,
    place_label: null,
    status: 'inbox',
    starred: false,
    created_at: '2026-10-19T02:00:00Z',
    updated_at: '2026-10-19T02:00:00Z',
    deleted_at: null,
    ...over,
  }
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  localStorage.clear()
  api.listMyNotes.mockReset().mockResolvedValue([
    note({ id: 'a', title: 'Made-up noodle bar', kind: 'restaurant' }),
    note({ id: 'b', title: 'Pretend kayak trip', kind: 'activity', status: 'keep' }),
  ])
  api.saveNote.mockReset().mockResolvedValue('saved')
  api.updateNote.mockReset().mockResolvedValue({})
})

const group = (name: string) => screen.getByRole('region', { name })

describe('NotesPage', () => {
  it('lists notes grouped by status', async () => {
    render(<NotesPage />, { wrapper: MemoryRouter })
    expect(await screen.findByText('Made-up noodle bar')).toBeInTheDocument()
    expect(within(group('Inbox')).getByText('Made-up noodle bar')).toBeInTheDocument()
    expect(within(group('Keep')).getByText('Pretend kayak trip')).toBeInTheDocument()
    expect(api.listMyNotes).toHaveBeenCalledWith('me')
  })

  it('quick adds a pasted address as a link note at the top', async () => {
    const user = userEvent.setup()
    render(<NotesPage />, { wrapper: MemoryRouter })
    await screen.findByText('Made-up noodle bar')
    const field = screen.getByRole('textbox', { name: 'Add a note' })
    await user.type(field, 'https://example.com{Enter}')
    const first = within(group('Inbox')).getAllByRole('listitem')[0]
    expect(first).toHaveTextContent('example.com')
    expect(within(first).getByText('Link')).toBeInTheDocument()
    expect(field).toHaveValue('')
    expect(field).toHaveFocus()
    expect(api.saveNote).toHaveBeenCalledWith(expect.objectContaining({ kind: 'link', url: 'https://example.com' }))
  })

  it('puts the text back when a note cannot be saved', async () => {
    api.saveNote.mockRejectedValue({ code: '42501' })
    const user = userEvent.setup()
    render(<NotesPage />, { wrapper: MemoryRouter })
    await screen.findByText('Made-up noodle bar')
    const field = screen.getByRole('textbox', { name: 'Add a note' })
    await user.type(field, 'Invented lookout{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't save that note. Try again.")
    expect(field).toHaveValue('Invented lookout')
  })

  it('stars a note', async () => {
    const user = userEvent.setup()
    render(<NotesPage />, { wrapper: MemoryRouter })
    await user.click(await screen.findByRole('button', { name: 'Star Made-up noodle bar' }))
    expect(api.updateNote).toHaveBeenCalledWith('a', { starred: true })
    expect(within(group('Starred')).getByText('Made-up noodle bar')).toBeInTheDocument()
  })

  it('saves only the changed fields from the editor', async () => {
    const user = userEvent.setup()
    render(<NotesPage />, { wrapper: MemoryRouter })
    // The page shows its remembered list first; wait for the fresh one.
    const inbox = await screen.findByRole('region', { name: 'Inbox' })
    await user.click(within(inbox).getByText('Made-up noodle bar'))
    const dialog = screen.getByRole('dialog', { name: 'Edit note' })
    expect(dialog).toHaveFocus()
    await user.type(within(dialog).getByLabelText('Tags'), 'food{Enter}')
    await user.click(within(dialog).getAllByRole('button', { name: 'Done' })[0])
    expect(api.updateNote).toHaveBeenCalledWith('a', { tags: ['food'] })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('narrows the list with the Restaurants filter', async () => {
    const user = userEvent.setup()
    render(<NotesPage />, { wrapper: MemoryRouter })
    await screen.findByText('Pretend kayak trip')
    await user.click(screen.getByRole('button', { name: 'Restaurants' }))
    expect(screen.getByText('Made-up noodle bar')).toBeInTheDocument()
    expect(screen.queryByText('Pretend kayak trip')).not.toBeInTheDocument()
  })
})
