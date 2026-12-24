import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { isConfigured } from '../../lib/supabase'
import { useSession } from '../auth/useSession'
import { cachedNotes, cacheNotes } from './cache'
import { makeNote } from './capture'
import { CountryList, countryText } from './CountryPicker'
import { filterNotes, groupNotes, knownTags } from './filter'
import NoteEditor from './NoteEditor'
import NoteRow from './NoteRow'
import { deleteNote, listMyNotes, saveNote, updateNote } from './notesApi'
import QuickAdd from './QuickAdd'
import Sheet from './Sheet'
import type { NewNote, Note, NoteKind, NotePatch } from './types'
import { useOnline, useOutbox } from './useOutbox'
import './notes.css'

const KIND_FILTERS: [NoteKind, string][] = [
  ['restaurant', 'Restaurants'],
  ['activity', 'Activities'],
  ['place', 'Places'],
  ['link', 'Links'],
]

function asNote(n: NewNote, userId: string): Note {
  return {
    ...n,
    owner_id: userId,
    shared_trip_id: null,
    notes: null,
    tags: [],
    lat: null,
    lng: null,
    country_code: null,
    place_label: null,
    status: 'inbox',
    starred: false,
    updated_at: n.created_at,
    deleted_at: null,
  }
}

function merge(list: Note[], extra: Note[]): Note[] {
  const have = new Set(list.map((n) => n.id))
  const add = extra.filter((n) => !have.has(n.id))
  if (!add.length) return list
  return [...list, ...add].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
}

export default function NotesPage() {
  const { session } = useSession()
  const userId = isConfigured ? (session?.user.id ?? null) : 'local'
  const online = useOnline()

  const [notes, setNotes] = useState<Note[]>(() => cachedNotes(userId))
  const [loaded, setLoaded] = useState(!isConfigured)
  const [loadFailed, setLoadFailed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // The globe opens a note by passing its id along.
  const location = useLocation()
  const navigate = useNavigate()
  const fromGlobe = (location.state as { openNote?: string } | null)?.openNote ?? null
  const [editingId, setEditingId] = useState<string | null>(fromGlobe)
  const [kind, setKind] = useState<NoteKind | null>(null)
  const [country, setCountry] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [showClosed, setShowClosed] = useState(false)
  const [pickingCountry, setPickingCountry] = useState(false)

  const saving = useRef(new Map<string, Note>()) // added here, not yet confirmed
  const version = useRef(0) // bumped by every local change
  const bar = useRef<HTMLDivElement>(null)
  const [barHeight, setBarHeight] = useState(140)

  const change = useCallback((fn: (list: Note[]) => Note[]) => {
    version.current++
    setNotes(fn)
  }, [])

  const reload = useCallback(async () => {
    if (!isConfigured || !userId) return
    try {
      let data: Note[]
      let at: number
      // Fetch again if something changed here while the list was on its way.
      do {
        at = version.current
        data = await listMyNotes(userId)
      } while (at !== version.current)
      setNotes(merge(data, [...saving.current.values()]))
      setLoadFailed(false)
    } catch {
      setLoadFailed(true)
    }
    setLoaded(true)
  }, [userId])

  const waiting = useOutbox(Boolean(userId), () => void reload())

  useEffect(() => {
    void reload()
    const onFocus = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) void reload()
    }
    document.addEventListener('visibilitychange', onFocus)
    window.addEventListener('online', onFocus)
    return () => {
      document.removeEventListener('visibilitychange', onFocus)
      window.removeEventListener('online', onFocus)
    }
  }, [reload])

  useEffect(() => {
    if (userId && loaded) cacheNotes(userId, notes)
  }, [userId, loaded, notes])

  // Keep the end of the list clear of the quick add bar, whatever its height.
  useEffect(() => {
    const el = bar.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setBarHeight(el.offsetHeight))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const owner = userId ?? 'local'
  const all = merge(
    notes,
    waiting.map((n) => asNote(n, owner)),
  )
  const unsent = new Set(isConfigured ? waiting.map((n) => n.id) : [])

  async function add(text: string, asKind: NoteKind): Promise<boolean> {
    const fresh = makeNote(text, asKind)
    const note = asNote(fresh, owner)
    setError(null)
    // Don't let the current filter hide what was just added.
    if (kind && kind !== note.kind) setKind(null)
    setCountry(null)
    setQuery('')
    saving.current.set(note.id, note)
    change((list) => [note, ...list])
    window.scrollTo?.(0, 0)
    try {
      // Without a database an online note just stays on screen.
      if (isConfigured || !navigator.onLine) await saveNote(fresh)
      return true
    } catch {
      change((list) => list.filter((n) => n.id !== note.id))
      setError("Couldn't save that note. Try again.")
      return false
    } finally {
      saving.current.delete(note.id)
    }
  }

  const patchLocal = (id: string, patch: NotePatch) =>
    change((list) => merge(list, all.filter((n) => n.id === id)).map((n) => (n.id === id ? { ...n, ...patch } : n)))

  async function save(id: string, patch: NotePatch) {
    if (isConfigured) await updateNote(id, patch)
    patchLocal(id, patch)
  }

  async function remove(id: string) {
    if (isConfigured) await deleteNote(id)
    change((list) => list.filter((n) => n.id !== id))
  }

  async function toggleStar(note: Note) {
    const starred = !note.starred
    setError(null)
    patchLocal(note.id, { starred })
    if (!isConfigured) return
    try {
      await updateNote(note.id, { starred })
    } catch {
      patchLocal(note.id, { starred: note.starred })
      setError("Couldn't save that star. Try again.")
    }
  }

  const shown = filterNotes(all, { kind, country, query, showClosed })
  const groups = groupNotes(shown)
  const hasClosed = all.some((n) => n.status === 'done' || n.status === 'dropped')
  const editing = all.find((n) => n.id === editingId)
  const lockedReason = !online
    ? "You're offline. Editing needs a connection."
    : editing && unsent.has(editing.id)
      ? 'This note is waiting to send. You can edit it once it has.'
      : null

  return (
    <>
      <section className="page notes-page" style={{ paddingBottom: barHeight + 8 }}>
        <h1>Notes</h1>

        <div className="chips" role="group" aria-label="Filter notes">
          <button
            type="button"
            className="chip"
            aria-pressed={!kind && !country}
            onClick={() => {
              setKind(null)
              setCountry(null)
            }}
          >
            All
          </button>
          {KIND_FILTERS.map(([k, label]) => (
            <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(kind === k ? null : k)}>
              {label}
            </button>
          ))}
          <button type="button" className="chip" aria-pressed={Boolean(country)} onClick={() => setPickingCountry(true)}>
            {country ? countryText(country) : 'Country'}
          </button>
        </div>

        <input
          className="field"
          type="search"
          aria-label="Search notes"
          placeholder="Search notes"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        {waiting.length > 0 && (
          <p className="outbox-chip small" role="status">
            {waiting.length} waiting to send
          </p>
        )}

        {loadFailed && (
          <p className="error" role="alert">
            Couldn't load your notes. Check your connection.{' '}
            <button type="button" className="btn-link" onClick={() => void reload()}>
              Try again
            </button>
          </p>
        )}

        {!all.length && loaded && !loadFailed && (
          <p className="muted">No notes yet. Add a restaurant, something to do, or a link.</p>
        )}
        {all.length > 0 && !shown.length && (
          <p className="muted">
            {kind || country || query.trim() ? 'No notes match.' : 'Nothing open. Your other notes are done or dropped.'}
          </p>
        )}

        {groups.map((g) => (
          <section key={g.key} aria-labelledby={`group-${g.key}`}>
            <h2 id={`group-${g.key}`} className="group-title">
              {g.label}
            </h2>
            <ul className="note-list">
              {g.notes.map((n) => (
                <NoteRow
                  key={n.id}
                  note={n}
                  starDisabled={!online || unsent.has(n.id)}
                  onOpen={() => setEditingId(n.id)}
                  onStar={() => void toggleStar(n)}
                />
              ))}
            </ul>
          </section>
        ))}

        {hasClosed && (
          <button type="button" className="btn-link" aria-pressed={showClosed} onClick={() => setShowClosed(!showClosed)}>
            {showClosed ? 'Hide done and dropped' : 'Show done and dropped'}
          </button>
        )}
      </section>

      <QuickAdd ref={bar} error={error} onAdd={add} />

      {pickingCountry && (
        <Sheet label="Filter by country" onClose={() => setPickingCountry(false)}>
          <div className="sheet-head">
            <button type="button" className="btn-link" onClick={() => setPickingCountry(false)}>
              Close
            </button>
          </div>
          <CountryList
            noneLabel="All countries"
            onPick={(code) => {
              setCountry(code)
              setPickingCountry(false)
            }}
          />
        </Sheet>
      )}

      {editing && (
        <NoteEditor
          key={editing.id}
          note={editing}
          suggestions={knownTags(all)}
          lockedReason={lockedReason}
          onSave={(patch) => save(editing.id, patch)}
          onDelete={() => remove(editing.id)}
          onClose={() => {
            setEditingId(null)
            if (fromGlobe) navigate('/globe', { replace: true })
          }}
        />
      )}
    </>
  )
}
