import { useState } from 'react'
import { UK_NATIONS } from '../../lib/countries'
import { formatYears } from '../../lib/dates'
import { countryText } from '../notes/CountryPicker'
import type { Note } from '../notes/types'
import { changeMark, parseYears } from './logic'
import type { BeenCountry, LogPlace, Mark, MarkChange } from './types'
import YearsField from './YearsField'

interface Props {
  code: string
  been: BeenCountry | undefined
  mark: Mark | undefined
  places: LogPlace[]
  notes: Note[]
  /** World Heritage sites here, or undefined when there are none. */
  sites?: { seen: number; sites: unknown[] }
  /** Why ticks can't be changed right now, or null. */
  lockedReason: string | null
  onMark: (next: MarkChange | null) => Promise<void>
  onCountry: (code: string) => void
  onSites: () => void
  onAdd: () => void
  onPlace: (id: string) => void
  onNote: (id: string) => void
  onClose: () => void
}

export default function CountryCard({ code, been, mark, places, notes, sites, lockedReason, onMark, onCountry, onSites, onAdd, onPlace, onNote, onClose }: Props) {
  const ticked = mark?.state === 'been'
  const going = Boolean(mark?.next_trip)
  const unable = Boolean(mark?.unable)
  const wanting = mark?.state === 'want' && !going
  const [years, setYears] = useState(formatYears(mark?.years ?? []))
  const [bad, setBad] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [editingYears, setEditingYears] = useState(false)
  const [showing, setShowing] = useState(false)
  const listed = places.length + notes.length
  const locked = lockedReason !== null || busy

  async function change(next: MarkChange | null) {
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

  const put = (patch: Partial<MarkChange>) => void change(changeMark(mark, patch))

  function toggleBeen() {
    // Ticking it off usually means the trip has happened.
    if (!ticked) put({ state: 'been', ...(going && { next_trip: false }) })
    else if (mark.years.length) setConfirming(true)
    else removeBeen()
  }

  const removeBeen = () => put({ state: going ? 'want' : 'none' })

  function toggleNext() {
    if (going) put({ next_trip: false, state: ticked ? 'been' : 'none' })
    else put({ next_trip: true, state: ticked ? 'been' : 'want' })
  }

  function saveYears() {
    const parsed = parseYears(years)
    setBad(!parsed)
    if (parsed) put({ years: parsed })
  }

  const line = been
    ? `Been${been.years.length ? ` · ${formatYears(been.years)}` : ''}`
    : going
      ? 'Next trip'
      : wanting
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
            {been && going && ' · going back next trip'}
            {unable && ' · unable to go for now'}
            {ticked && !editingYears && (
              <>
                {' · '}
                <button type="button" className="line-link" onClick={() => setEditingYears(true)}>
                  {mark.years.length ? 'Edit years' : 'Add years'}
                </button>
              </>
            )}
          </p>
        </div>
        <button type="button" className="card-close" aria-label="Close" onClick={onClose}>
          ✕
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
            <button type="button" className="btn btn-danger" onClick={removeBeen}>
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
              aria-pressed={wanting}
              disabled={locked}
              onClick={() => put({ state: wanting ? 'none' : 'want', ...(going && { next_trip: false }) })}
            >
              {wanting ? '✓ Want to go' : 'Want to go'}
            </button>
          )}
          {code !== 'GB' && (
            <button type="button" className="btn tick-next" aria-pressed={going} disabled={locked} onClick={toggleNext}>
              {going ? '✓ Next trip' : 'Next trip'}
            </button>
          )}
          {code !== 'GB' && (
            <button type="button" className="btn tick-unable" aria-pressed={unable} disabled={locked} onClick={() => put({ unable: !unable })}>
              {unable ? '✓ Unable' : 'Unable'}
            </button>
          )}
        </div>
      )}

      {ticked && !confirming && editingYears && (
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

      <div className="card-links">
        {sites && (
          <button type="button" onClick={onSites}>
            <span className="swatch swatch-unesco" />
            UNESCO{' '}
            <span className="muted">
              {sites.seen} of {sites.sites.length}
            </span>
          </button>
        )}
        {listed > 0 && (
          <button type="button" aria-expanded={showing} onClick={() => setShowing(!showing)}>
            {!notes.length ? 'Places' : places.length ? 'Places & notes' : 'Notes'} <span className="muted">{listed}</span> {showing ? '▴' : '▾'}
          </button>
        )}
        <button type="button" aria-label="+ Add a city or place here" disabled={locked} onClick={onAdd}>
          + Add
        </button>
      </div>

      {showing && (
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
