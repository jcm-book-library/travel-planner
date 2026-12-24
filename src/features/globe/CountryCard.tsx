import { useState } from 'react'
import { UK_NATIONS } from '../../lib/countries'
import { formatYears } from '../../lib/dates'
import { countryText } from '../notes/CountryPicker'
import type { Note } from '../notes/types'
import { parseYears } from './logic'
import type { BeenCountry, LogPlace, Mark } from './types'
import YearsField from './YearsField'

interface Props {
  code: string
  been: BeenCountry | undefined
  mark: Mark | undefined
  places: LogPlace[]
  notes: Note[]
  /** Why ticks can't be changed right now, or null. */
  lockedReason: string | null
  onMark: (next: Pick<Mark, 'state' | 'years'> | null) => Promise<void>
  onCountry: (code: string) => void
  onAdd: () => void
  onPlace: (id: string) => void
  onNote: (id: string) => void
  onClose: () => void
}

export default function CountryCard({ code, been, mark, places, notes, lockedReason, onMark, onCountry, onAdd, onPlace, onNote, onClose }: Props) {
  const ticked = mark?.state === 'been'
  const [years, setYears] = useState(formatYears(mark?.years ?? []))
  const [bad, setBad] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const locked = lockedReason !== null || busy

  async function change(next: Pick<Mark, 'state' | 'years'> | null) {
    setBusy(true)
    setFailed(false)
    setConfirming(false)
    try {
      await onMark(next)
    } catch {
      setFailed(true)
    }
    setBusy(false)
  }

  function toggleBeen() {
    if (!ticked) void change({ state: 'been', years: mark?.years ?? [] })
    else if (mark.years.length) setConfirming(true)
    else void change(null)
  }

  function saveYears() {
    const parsed = parseYears(years)
    setBad(!parsed)
    if (parsed) void change({ state: 'been', years: parsed })
  }

  const line = been
    ? `Been${been.years.length ? ` · ${formatYears(been.years)}` : ''}`
    : mark?.state === 'want'
      ? 'Want to go'
      : 'Not yet'

  return (
    <section className="country-card" aria-label="Country">
      <div className="card-head">
        <div>
          <h2>{countryText(code)}</h2>
          <p className="muted">
            {line}
            {been && !ticked && ' (from your places or trips)'}
          </p>
        </div>
        <button type="button" className="btn-link" onClick={onClose}>
          Close
        </button>
      </div>

      {lockedReason && <p className="small">{lockedReason}</p>}
      {failed && (
        <p className="error" role="alert">
          Couldn't save that. Try again.
        </p>
      )}

      {code === 'GB' && (
        <>
          <p className="small">Which part? Tick each one you've been to{ticked ? ', then remove this UK tick' : ''}.</p>
          <ul className="card-list">
            {UK_NATIONS.map(([c]) => (
              <li key={c}>
                <button type="button" onClick={() => onCountry(c)}>
                  {countryText(c)}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {confirming ? (
        <div className="confirm" role="group" aria-label="Confirm">
          <p>Remove this tick and its years ({formatYears(mark?.years ?? [])})?</p>
          <div className="globe-row">
            <button type="button" className="btn btn-danger" onClick={() => void change(null)}>
              Remove
            </button>
            <button type="button" className="btn" onClick={() => setConfirming(false)}>
              Keep it
            </button>
          </div>
        </div>
      ) : (
        <div className="globe-row" role="group" aria-label="Tick this country">
          {(code !== 'GB' || ticked) && (
          <button type="button" className="btn tick-been" aria-pressed={ticked} disabled={locked} onClick={toggleBeen}>
            {ticked ? '✓ Been' : 'Been'}
          </button>
          )}
          {!been && code !== 'GB' && (
            <button
              type="button"
              className="btn tick-want"
              aria-pressed={mark?.state === 'want'}
              disabled={locked}
              onClick={() => void change(mark?.state === 'want' ? null : { state: 'want', years: [] })}
            >
              {mark?.state === 'want' ? '✓ Want to go' : 'Want to go'}
            </button>
          )}
        </div>
      )}

      {ticked && !confirming && (
        <form
          className="years-form"
          onSubmit={(e) => {
            e.preventDefault()
            saveYears()
          }}
        >
          <YearsField id="country-years" value={years} bad={bad} onChange={setYears} />
          {years !== formatYears(mark.years) && (
            <button type="submit" className="btn btn-primary" disabled={locked}>
              Save years
            </button>
          )}
        </form>
      )}

      <button type="button" className="btn-link" disabled={locked} onClick={onAdd}>
        + Add a city or place here
      </button>

      {places.length + notes.length > 0 && (
        <ul className="card-list">
          {places.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onPlace(p.id)}>
                {p.name} <span className="muted">{formatYears(p.years)}</span>
              </button>
            </li>
          ))}
          {notes.map((n) => (
            <li key={n.id}>
              <button type="button" onClick={() => onNote(n.id)}>
                {n.title} <span className="muted">note</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
