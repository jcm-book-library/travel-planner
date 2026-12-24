import { lazy, Suspense, useState } from 'react'
import { formatDate } from '../../lib/dates'
import { parseTags } from './capture'
import { CountryList, countryText } from './CountryPicker'
import { KIND_LABELS } from './KindIcon'
import Sheet from './Sheet'
import { NOTE_KINDS, NOTE_STATUSES, type Note, type NotePatch, type NoteStatus } from './types'

// The map library is big, so it only loads when a pin is wanted.
const PinPicker = lazy(() => import('../globe/PinPicker'))

const STATUS_LABELS: Record<NoteStatus, string> = { inbox: 'Inbox', keep: 'Keep', done: 'Done', dropped: 'Dropped' }

interface Props {
  note: Note
  suggestions: string[]
  // Why the note can't be changed right now, or null.
  lockedReason: string | null
  onSave: (patch: NotePatch) => Promise<void>
  onDelete: () => Promise<void>
  onClose: () => void
}

function changes(before: Note, after: Note): NotePatch {
  const patch: Record<string, unknown> = {}
  const keys = ['title', 'kind', 'notes', 'url', 'tags', 'lat', 'lng', 'country_code', 'place_label', 'status', 'starred'] as const
  for (const k of keys) if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) patch[k] = after[k]
  return patch as NotePatch
}

export default function NoteEditor({ note, suggestions, lockedReason, onSave, onDelete, onClose }: Props) {
  // The note as it was when opened, so a background refresh can't turn into an edit.
  const [original] = useState(note)
  const [draft, setDraft] = useState(note)
  const [tagText, setTagText] = useState('')
  const [picking, setPicking] = useState<'country' | 'pin' | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const locked = lockedReason !== null

  const set = (p: Partial<Note>) => setDraft((d) => ({ ...d, ...p }))
  const addTags = (input: string) => {
    set({ tags: parseTags([...draft.tags, input].join(',')) })
    setTagText('')
  }
  const have = new Set(draft.tags.map((t) => t.toLowerCase()))
  const offered = suggestions
    .filter((t) => !have.has(t.toLowerCase()) && t.toLowerCase().includes(tagText.trim().toLowerCase()))
    .slice(0, 8)

  async function run(action: () => Promise<void>, failed: string) {
    setBusy(true)
    setError(null)
    try {
      await action()
      onClose()
    } catch {
      setError(failed)
      setBusy(false)
    }
  }

  function done() {
    const next: Note = {
      ...draft,
      title: draft.title.trim(),
      notes: draft.notes?.trim() || null,
      url: draft.url?.trim() || null,
      place_label: draft.place_label?.trim() || null,
      tags: parseTags([...draft.tags, tagText].join(',')),
    }
    if (!next.title) {
      setError('Give the note a title.')
      return
    }
    const patch = changes(original, next)
    if (!Object.keys(patch).length) {
      onClose()
      return
    }
    void run(() => onSave(patch), "Couldn't save your changes. Try again.")
  }

  const doneButton = (className: string) => (
    <button type="button" className={className} disabled={locked || busy} onClick={done}>
      Done
    </button>
  )

  if (picking === 'pin') {
    const { lat, lng } = draft
    return (
      <Suspense fallback={null}>
        <PinPicker
          start={lat !== null && lng !== null ? { lat, lng } : null}
          onClose={() => setPicking(null)}
          onUse={(pin) => {
            set({
              lat: pin.lat,
              lng: pin.lng,
              country_code: pin.country_code ?? draft.country_code,
              place_label: draft.place_label?.trim() ? draft.place_label : pin.label,
            })
            setPicking(null)
          }}
          onRemove={
            lat === null
              ? undefined
              : () => {
                  set({ lat: null, lng: null })
                  setPicking(null)
                }
          }
        />
      </Suspense>
    )
  }

  if (picking === 'country') {
    return (
      <Sheet key="countries" label="Choose a country" onClose={() => setPicking(null)}>
        <div className="sheet-head">
          <button type="button" className="btn-link" onClick={() => setPicking(null)}>
            Back
          </button>
        </div>
        <CountryList
          noneLabel="No country"
          onPick={(code) => {
            set({ country_code: code })
            setPicking(null)
          }}
        />
      </Sheet>
    )
  }

  return (
    <Sheet key="editor" label="Edit note" onClose={onClose}>
      <div className="sheet-head">
        <button type="button" className="btn-link" onClick={onClose}>
          Close
        </button>
        {doneButton('btn btn-primary sheet-done')}
      </div>
      {lockedReason && <p role="status">{lockedReason}</p>}

      <fieldset className="plain" disabled={locked || busy}>
        <label htmlFor="note-title">Title</label>
        <input id="note-title" className="field" value={draft.title} onChange={(e) => set({ title: e.target.value })} />

        <span className="group-label">Kind</span>
        <div className="chips chips-wrap" role="group" aria-label="Kind">
          {NOTE_KINDS.map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={draft.kind === k} onClick={() => set({ kind: k })}>
              {KIND_LABELS[k]}
            </button>
          ))}
        </div>

        <label htmlFor="note-notes">Notes</label>
        <textarea
          id="note-notes"
          className="field"
          rows={4}
          value={draft.notes ?? ''}
          onChange={(e) => set({ notes: e.target.value })}
        />

        <label htmlFor="note-url">Link</label>
        <input
          id="note-url"
          className="field"
          type="url"
          inputMode="url"
          value={draft.url ?? ''}
          onChange={(e) => set({ url: e.target.value })}
        />
      </fieldset>
      {/^https?:\/\//i.test(draft.url ?? '') && (
        <a className="open-link" href={draft.url!} target="_blank" rel="noreferrer">
          Open link
        </a>
      )}
      <fieldset className="plain" disabled={locked || busy}>
        <label htmlFor="note-place">Place</label>
        <input
          id="note-place"
          className="field"
          placeholder="e.g. near the old town"
          value={draft.place_label ?? ''}
          onChange={(e) => set({ place_label: e.target.value })}
        />

        <span className="group-label">Country</span>
        <button type="button" className="field picker-button" onClick={() => setPicking('country')}>
          {draft.country_code ? countryText(draft.country_code) : 'No country'}
        </button>

        <label htmlFor="note-tags">Tags</label>
        {draft.tags.length > 0 && (
          <div className="chips chips-wrap">
            {draft.tags.map((t) => (
              <button
                key={t}
                type="button"
                className="chip"
                aria-label={`Remove tag ${t}`}
                onClick={() => set({ tags: draft.tags.filter((x) => x !== t) })}
              >
                {t} ×
              </button>
            ))}
          </div>
        )}
        <input
          id="note-tags"
          className="field"
          placeholder="Type a tag and press Enter"
          autoCapitalize="none"
          enterKeyHint="enter"
          value={tagText}
          onChange={(e) => setTagText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              addTags(tagText)
            }
          }}
        />
        {offered.length > 0 && (
          <div className="chips chips-wrap" role="group" aria-label="Tags used before">
            {offered.map((t) => (
              <button key={t} type="button" className="chip" onClick={() => addTags(t)}>
                + {t}
              </button>
            ))}
          </div>
        )}

        <span className="group-label">Status</span>
        <div className="chips chips-wrap" role="group" aria-label="Status">
          {NOTE_STATUSES.map((s) => (
            <button key={s} type="button" className="chip" aria-pressed={draft.status === s} onClick={() => set({ status: s })}>
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>

        <span className="group-label">Star</span>
        <div className="chips">
          <button type="button" className="chip" aria-pressed={draft.starred} onClick={() => set({ starred: !draft.starred })}>
            {draft.starred ? '★ Starred' : '☆ Star this note'}
          </button>
        </div>

        <span className="group-label">Pin</span>
        <button type="button" className="btn" onClick={() => setPicking('pin')}>
          {draft.lat === null ? 'Add a pin' : 'Move or remove the pin'}
        </button>
      </fieldset>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="sheet-foot">
        {doneButton('btn btn-primary')}
        {confirming ? (
          <div className="confirm" role="group" aria-label="Confirm delete">
            <p>Delete this note?</p>
            <button
              type="button"
              className="btn btn-danger"
              disabled={locked || busy}
              onClick={() => void run(onDelete, "Couldn't delete that note. Try again.")}
            >
              Delete note
            </button>
            <button type="button" className="btn" onClick={() => setConfirming(false)}>
              Keep it
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-danger" disabled={locked || busy} onClick={() => setConfirming(true)}>
            Delete
          </button>
        )}
        <p className="muted small">Added {formatDate(original.created_at)}</p>
      </div>
    </Sheet>
  )
}
