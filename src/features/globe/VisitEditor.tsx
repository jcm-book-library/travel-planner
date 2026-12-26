import { useState } from 'react'
import { formatWhen, parseWhen } from '../../lib/dates'
import Sheet from '../notes/Sheet'
import { stopsOf, tripsByYear } from '../trips/logic'
import { peopleText } from './logic'
import PeopleFields, { usePeople } from './PeopleFields'
import type { Trip, Visit } from './types'
import WhenField from './WhenField'

interface Props {
  visit: Visit
  isNew: boolean
  placeName: string
  /** Names used before. */
  known: string[]
  /** Null before P006_trips.sql has been run. */
  trips: Trip[] | null
  visits: Visit[]
  lockedReason: string | null
  onSave: (v: Visit) => Promise<void>
  onDelete: () => Promise<void>
  onClose: () => void
}

export default function VisitEditor({ visit, isNew, placeName, known, trips, visits, lockedReason, onSave, onDelete, onClose }: Props) {
  const [when, setWhen] = useState(visit.visited_on ? formatWhen(visit, true) : '')
  const who = usePeople(visit, known)
  const [tripId, setTripId] = useState(visit.trip_id)
  const [note, setNote] = useState(visit.note ?? '')
  const [badDate, setBadDate] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const locked = lockedReason !== null || busy

  const date = parseWhen(when)
  const trip = trips?.find((t) => t.id === tripId)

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
    setBadDate(!date)
    if (!date) return
    // Joining a trip puts it at the end of the route.
    const sort = !tripId ? null : tripId === visit.trip_id ? visit.trip_sort : 1 + Math.max(0, ...stopsOf(visits, tripId).map((v) => v.trip_sort ?? 0))
    void run(
      () =>
        onSave({
          ...visit,
          ...date,
          ...who.value,
          trip_id: tripId,
          trip_sort: sort,
          note: note.trim() || null,
        }),
      "Couldn't save that visit. Try again.",
    )
  }

  return (
    <Sheet label={isNew ? 'Add a visit' : 'Edit visit'} onClose={onClose}>
      <div className="sheet-head">
        <button type="button" className="btn-link" onClick={onClose}>
          Back
        </button>
        <button type="button" className="btn btn-primary sheet-done" disabled={locked} onClick={save}>
          Save
        </button>
      </div>
      <h2 className="group-title">{placeName}</h2>
      {lockedReason && <p role="status">{lockedReason}</p>}

      <fieldset className="plain" disabled={locked}>
        <WhenField
          id="visit-when"
          value={when}
          bad={badDate}
          blank={trip?.visited_on ? `Same as the trip: ${formatWhen(trip, true)}.` : undefined}
          onChange={setWhen}
        />

        {trips && trips.length > 0 && (
          <>
            <label htmlFor="visit-trip">Trip</label>
            <select id="visit-trip" className="field" value={tripId ?? ''} onChange={(e) => setTripId(e.target.value || null)}>
              <option value="">Not on a trip</option>
              {tripsByYear(trips).map((g) => (
                <optgroup key={g.heading} label={g.heading}>
                  {g.trips.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </>
        )}

        <PeopleFields id="visit" who={who} known={known} placeholder={trip && peopleText(trip) ? `Same as the trip: ${peopleText(trip)}` : undefined} />

        <label htmlFor="visit-note">Note</label>
        <textarea id="visit-note" className="field" rows={4} value={note} onChange={(e) => setNote(e.target.value)} />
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
              <p>Delete this visit?</p>
              <button type="button" className="btn btn-danger" disabled={locked} onClick={() => void run(onDelete, "Couldn't delete that visit. Try again.")}>
                Delete visit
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
