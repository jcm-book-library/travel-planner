import { lazy, Suspense, useState } from 'react'
import { countryName } from '../../lib/countries'
import { formatWhen, parseWhen, type RoughDate } from '../../lib/dates'
import AddPlace from '../globe/AddPlace'
import { fold } from '../globe/cities'
import { fromPin, fromSearch } from '../globe/newPlace'
import PeopleFields, { usePeople } from '../globe/PeopleFields'
import type { LogPlace, Trip, Visit } from '../globe/types'
import WhenField from '../globe/WhenField'
import Sheet from '../notes/Sheet'
import { gap, matchStops, stopsOf, type Stop } from './logic'

// Loaded only when a pin is dropped, as it brings the map library with it.
const PinPicker = lazy(() => import('../globe/PinPicker'))

const NO_DATE: RoughDate = { visited_on: null, date_kind: null }
const SHOWN = 30

interface Props {
  trip: Trip
  isNew: boolean
  places: LogPlace[]
  visits: Visit[]
  /** Names used before. */
  known: string[]
  lockedReason: string | null
  onSave: (trip: Trip, stops: { id: string; place_id: string }[], added: LogPlace[]) => Promise<void>
  onDelete: () => Promise<void>
  /** `saved` is false when I backed out. */
  onClose: (saved: boolean) => void
}

export default function TripEditor({ trip, isNew, places, visits, known, lockedReason, onSave, onDelete, onClose }: Props) {
  const [name, setName] = useState(trip.name)
  const [when, setWhen] = useState(trip.visited_on ? formatWhen(trip, true) : '')
  const [stops, setStops] = useState<Stop[]>(() =>
    stopsOf(visits, trip.id).flatMap((v) => {
      const place = places.find((p) => p.id === v.place_id)
      return place ? [{ id: v.id, place, saved: true }] : []
    }),
  )
  const who = usePeople(trip, known)
  const [purpose, setPurpose] = useState(trip.purpose ?? '')
  const [find, setFind] = useState('')
  const [adding, setAdding] = useState<'search' | 'pin' | null>(null)
  const [changed, setChanged] = useState(false)
  const [tried, setTried] = useState(false)
  const [confirming, setConfirming] = useState<'delete' | 'leave' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const locked = lockedReason !== null || busy

  const date = parseWhen(when)
  const matched = matchStops(stops, visits, date ?? NO_DATE)
  // Places that aren't in my list yet are saved with the trip, so backing out leaves nothing behind.
  const added = [...new Map(stops.map((s) => [s.place.id, s.place])).values()].filter((p) => !places.some((q) => q.id === p.id))
  const all = [...places, ...added]

  const fits = (p: LogPlace) => date !== null && visits.some((v) => v.place_id === p.id && !v.trip_id && gap(v, date) !== null)
  const q = fold(find.trim())
  const found = all
    .filter((p) => !q || fold(p.name).includes(q) || fold(countryName(p.country_code)).startsWith(q))
    .map((p) => ({ place: p, fits: fits(p) }))
    .sort((a, b) => Number(b.fits) - Number(a.fits) || a.place.name.localeCompare(b.place.name))

  const change = (next: Stop[]) => {
    setStops(next)
    setChanged(true)
  }
  const pick = (place: LogPlace) => {
    setAdding(null)
    setFind('')
    if (stops[stops.length - 1]?.place.id !== place.id) change([...stops, { id: crypto.randomUUID(), place, saved: false }])
  }

  if (adding === 'pin') {
    return (
      <Suspense fallback={null}>
        <PinPicker start={null} onClose={() => setAdding(null)} onUse={(pin) => pick({ ...fromPin(pin), name: pin.label || 'Dropped pin' })} />
      </Suspense>
    )
  }
  if (adding) {
    return (
      <AddPlace
        key="add"
        country={null}
        places={all}
        onPick={(f) => pick(fromSearch(f))}
        onOpen={(id) => pick(all.find((p) => p.id === id)!)}
        onPin={() => setAdding('pin')}
        onClose={() => setAdding(null)}
      />
    )
  }

  async function run(action: () => Promise<void>, failed: string) {
    setBusy(true)
    setError(null)
    try {
      await action()
      onClose(true)
    } catch {
      setError(failed)
      setBusy(false)
    }
  }

  function save() {
    setTried(true)
    if (!name.trim() || !date) return
    void run(
      () =>
        onSave(
          { ...trip, ...date, ...who.value, name: name.trim(), purpose: purpose.trim() || null },
          matched.map(({ stop, visit }) => ({ id: visit?.id ?? stop.id, place_id: stop.place.id })),
          added,
        ),
      "Couldn't save that trip. Try again.",
    )
  }

  const leave = () => (changed && confirming !== 'leave' ? setConfirming('leave') : onClose(false))

  return (
    <Sheet key="trip" label={isNew ? 'New trip' : 'Edit trip'} onClose={leave}>
      <div className="sheet-head">
        <button type="button" className="btn-link" onClick={leave}>
          Back
        </button>
        <button type="button" className="btn btn-primary sheet-done" disabled={locked} onClick={save}>
          Save
        </button>
      </div>
      {confirming === 'leave' && (
        <div className="confirm" role="group" aria-label="Leave without saving">
          <p>Leave without saving this trip?</p>
          <button type="button" className="btn btn-danger" onClick={() => onClose(false)}>
            Leave
          </button>
          <button type="button" className="btn" onClick={() => setConfirming(null)}>
            Keep going
          </button>
        </div>
      )}
      {lockedReason && <p role="status">{lockedReason}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <fieldset className="plain" disabled={locked} onChange={() => setChanged(true)}>
        <label htmlFor="trip-name">Name</label>
        <input
          id="trip-name"
          className="field"
          autoComplete="off"
          placeholder="What you call it"
          aria-invalid={tried && !name.trim()}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        {tried && !name.trim() && (
          <p className="error" role="alert">
            Give the trip a name first.
          </p>
        )}

        <WhenField id="trip-when" value={when} bad={tried} onChange={setWhen} />

        <h2 className="trip-heading">Where did you go?</h2>
        {stops.length > 0 ? (
          <ol className="route-list" aria-label="Route">
            {matched.map(({ stop, visit }, i) => (
              <li key={stop.id}>
                <span className="route-number">{i + 1}</span>
                <span className="route-name">
                  {stop.place.name}
                  {!stop.saved && visit && <span className="muted small">uses your {formatWhen(visit).replace(/^A/, 'a')} visit</span>}
                </span>
                {i > 0 && (
                  <button
                    type="button"
                    aria-label={`Move ${stop.place.name} up`}
                    onClick={() => change([...stops.slice(0, i - 1), stops[i], stops[i - 1], ...stops.slice(i + 1)])}
                  >
                    ↑
                  </button>
                )}
                <button type="button" aria-label={`Take ${stop.place.name} off`} onClick={() => change(stops.filter((s) => s.id !== stop.id))}>
                  ✕
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">Tap your places in the order you went.</p>
        )}
        <input
          className="field"
          type="search"
          aria-label="Find one of my places"
          placeholder="Find one of my places…"
          autoComplete="off"
          value={find}
          onChange={(e) => setFind(e.target.value)}
        />
        <ul className="card-list pick-list" aria-label="My places">
          {found.slice(0, SHOWN).map(({ place: p, fits: f }) => (
            <li key={p.id}>
              <button type="button" onClick={() => pick(p)}>
                {p.name}{' '}
                <span className="muted">
                  {countryName(p.country_code)}
                  {f && <strong> · there around then</strong>}
                </span>
              </button>
            </li>
          ))}
          {found.length > SHOWN && <li className="muted small">{found.length - SHOWN} more. Type a name or country to find them.</li>}
        </ul>
        <button type="button" className="btn" onClick={() => setAdding('search')}>
          + Somewhere new
        </button>

        <div className="trip-who">
          <PeopleFields id="trip" who={who} known={known} />
        </div>

        <label htmlFor="trip-purpose">What was it for?</label>
        <input
          id="trip-purpose"
          className="field"
          autoComplete="off"
          placeholder="e.g. a wedding (optional)"
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
        />
      </fieldset>

      <div className="sheet-foot">
        <button type="button" className="btn btn-primary" disabled={locked} onClick={save}>
          Save
        </button>
        {!isNew &&
          (confirming === 'delete' ? (
            <div className="confirm" role="group" aria-label="Confirm delete">
              <p>Delete this trip? Your places stay, and so do visits with a date, people or note of their own.</p>
              <button type="button" className="btn btn-danger" disabled={locked} onClick={() => void run(onDelete, "Couldn't delete that trip. Try again.")}>
                Delete trip
              </button>
              <button type="button" className="btn" onClick={() => setConfirming(null)}>
                Keep it
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-danger" disabled={locked} onClick={() => setConfirming('delete')}>
              Delete
            </button>
          ))}
      </div>
    </Sheet>
  )
}
