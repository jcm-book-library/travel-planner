import type { Note, NoteKind } from './types'

export interface NoteFilter {
  kind?: NoteKind | null
  country?: string | null
  tag?: string | null
  query?: string
  showClosed?: boolean // include done and dropped
}

export function filterNotes(notes: Note[], f: NoteFilter): Note[] {
  const q = (f.query ?? '').trim().toLowerCase()
  const tag = f.tag?.toLowerCase()
  return notes.filter((n) => {
    if (!f.showClosed && (n.status === 'done' || n.status === 'dropped')) return false
    if (f.kind && n.kind !== f.kind) return false
    if (f.country && n.country_code !== f.country) return false
    if (tag && !n.tags.some((t) => t.toLowerCase() === tag)) return false
    if (q) {
      const hay = [n.title, n.notes, n.place_label, n.url, ...n.tags].filter(Boolean).join(' ').toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
}

export interface NoteGroup {
  key: 'starred' | 'inbox' | 'keep' | 'done' | 'dropped'
  label: string
  notes: Note[]
}

// Starred first (whatever their status), then Inbox, Keep, Done, Dropped. Empty groups are left out.
export function groupNotes(notes: Note[]): NoteGroup[] {
  const groups: NoteGroup[] = [
    { key: 'starred', label: 'Starred', notes: notes.filter((n) => n.starred) },
    { key: 'inbox', label: 'Inbox', notes: notes.filter((n) => !n.starred && n.status === 'inbox') },
    { key: 'keep', label: 'Keep', notes: notes.filter((n) => !n.starred && n.status === 'keep') },
    { key: 'done', label: 'Done', notes: notes.filter((n) => !n.starred && n.status === 'done') },
    { key: 'dropped', label: 'Dropped', notes: notes.filter((n) => !n.starred && n.status === 'dropped') },
  ]
  return groups.filter((g) => g.notes.length)
}

// Tags already used, most used first, for suggestions in the editor.
export function knownTags(notes: Note[]): string[] {
  const count = new Map<string, { tag: string; n: number }>()
  for (const note of notes)
    for (const t of note.tags) {
      const k = t.toLowerCase()
      const c = count.get(k)
      if (c) c.n++
      else count.set(k, { tag: t, n: 1 })
    }
  return [...count.values()].sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag)).map((c) => c.tag)
}
