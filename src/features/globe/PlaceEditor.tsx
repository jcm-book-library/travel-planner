import { useState } from 'react'
import { formatYears } from '../../lib/dates'
import { CountryList, countryText } from '../notes/CountryPicker'
import Sheet from '../notes/Sheet'
import { parseYears } from './logic'
import PinPicker from './PinPicker'
import { PLACE_KIND_LABELS, PLACE_KINDS, type LogPlace } from './types'
import YearsField from './YearsField'

interface Props {
  place: LogPlace
  isNew: boolean
  /** Visits hold the dates, so years are only typed on a new place (or before P005 has been run). */
  hasVisits: boolean
  lockedReason: string | null
  onSave: (p: LogPlace) => Promise<void>
  onDelete: () => Promise<void>
  onClose: () => void
}

export default function PlaceEditor({ place, isNew, hasVisits, lockedReason, onSave, onDelete, onClose }: Props) {
  const [draft, setDraft] = useState(place)
  const [years, setYears] = useState(formatYears(place.years))
  const [times, setTimes] = useState(place.times_about ? String(place.times_about) : '')
  const [badYears, setBadYears] = useState(false)
  const [picking, setPicking] = useState<'country' | 'pin' | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const locked = lockedReason !== null || busy
  const set = (p: Partial<LogPlace>) => setDraft((d) => ({ ...d, ...p }))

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

  function save() {
    const name = draft.name.trim()
    const parsed = parseYears(years)
    setBadYears(!parsed)
    setError(name ? null : 'Give the place a name.')
    if (!name || !parsed) return
    void run(
      () => onSave({ ...draft, name, years: parsed, note: draft.note?.trim() || null, times_about: Number(times) || null }),
      "Couldn't save that place. Try again.",
    )
  }

  if (picking === 'pin') {
    return (
      <PinPicker
        start={draft.lat !== null && draft.lng !== null ? { lat: draft.lat, lng: draft.lng } : null}
        onClose={() => setPicking(null)}
        onUse={(pin) => {
          set({ lat: pin.lat, lng: pin.lng, country_code: pin.country_code ?? draft.country_code })
          setPicking(null)
        }}
      />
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
    <Sheet key="place" label={isNew ? 'Add a place' : 'Edit place'} onClose={onClose}>
      <div className="sheet-head">
        <button type="button" className="btn-link" onClick={onClose}>
          {isNew ? 'Cancel' : 'Close'}
        </button>
        <button type="button" className="btn btn-primary sheet-done" disabled={locked} onClick={save}>
          Save
        </button>
      </div>
      {lockedReason && <p role="status">{lockedReason}</p>}

      <fieldset className="plain" disabled={locked}>
        <label htmlFor="place-name">Name</label>
        <input id="place-name" className="field" value={draft.name} onChange={(e) => set({ name: e.target.value })} />

        {(isNew || !hasVisits) && <YearsField id="place-years" value={years} bad={badYears} onChange={setYears} />}

        {hasVisits && (
          <>
            <label htmlFor="place-times">About how many times?</label>
            <input
              id="place-times"
              className="field"
              inputMode="numeric"
              placeholder="e.g. 7 (optional)"
              value={times}
              onChange={(e) => setTimes(e.target.value.replace(/\D/g, '').slice(0, 4))}
            />
          </>
        )}

        <span className="group-label">Kind</span>
        <div className="chips chips-wrap" role="group" aria-label="Kind">
          {PLACE_KINDS.map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={draft.kind === k} onClick={() => set({ kind: k })}>
              {PLACE_KIND_LABELS[k]}
            </button>
          ))}
        </div>

        <span className="group-label">Country</span>
        <button type="button" className="field picker-button" onClick={() => setPicking('country')}>
          {draft.country_code ? countryText(draft.country_code) : 'No country'}
        </button>

        <label htmlFor="place-note">Note</label>
        <textarea
          id="place-note"
          className="field"
          rows={3}
          value={draft.note ?? ''}
          onChange={(e) => set({ note: e.target.value })}
        />

        <button type="button" className="btn" onClick={() => setPicking('pin')}>
          {draft.lat === null ? 'Add a pin' : 'Move the pin'}
        </button>
      </fieldset>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="sheet-foot">
        <button type="button" className="btn btn-primary" disabled={locked} onClick={save}>
          Save
        </button>
        {!isNew &&
          (confirming ? (
            <div className="confirm" role="group" aria-label="Confirm delete">
              <p>Delete this place?</p>
              <button
                type="button"
                className="btn btn-danger"
                disabled={locked}
                onClick={() => void run(onDelete, "Couldn't delete that place. Try again.")}
              >
                Delete place
              </button>
              <button type="button" className="btn" onClick={() => setConfirming(false)}>
                Keep it
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-danger" disabled={locked} onClick={() => setConfirming(true)}>
              Delete
            </button>
          ))}
      </div>
    </Sheet>
  )
}
