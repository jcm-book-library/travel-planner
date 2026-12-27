import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { countryName } from '../../lib/countries'
import { formatWhen } from '../../lib/dates'
import { knownPeople, peopleText } from '../globe/logic'
import type { Trip, Visit } from '../globe/types'
import { useBeen } from '../globe/useBeen'
import { useGlobeData } from '../globe/useGlobeData'
import VisitEditor from '../globe/VisitEditor'
import { useOnline } from '../notes/useOutbox'
import '../notes/notes.css'
import '../globe/globe.css'
import { routeOf, tripsByYear } from './logic'
import RouteThumb from './RouteThumb'
import './trips.css'
import TripEditor from './TripEditor'
import TripView from './TripView'

const newTrip = (): Trip => ({ id: crypto.randomUUID(), name: '', visited_on: null, date_kind: null, purpose: null, people: null, others: null })

export default function TripsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data, loaded, loadFailed, reload, saveTrip, removeTrip, saveVisit, removeVisit } = useGlobeData()
  const { been, next, codeOf } = useBeen(data)
  const online = useOnline()
  const lockedReason = online ? null : "You're offline. Changes need a connection."
  const [editing, setEditing] = useState<{ trip: Trip; isNew: boolean } | null>(null)
  const [visit, setVisit] = useState<Visit | null>(null)

  const visits = data.visits ?? []
  const trips = data.trips ?? []
  const known = knownPeople([...visits, ...trips])
  const trip = id ? trips.find((t) => t.id === id) : undefined
  const onTrips = new Set(visits.filter((v) => v.trip_id).map((v) => v.place_id))
  const loose = data.places.filter((p) => p.kind !== 'home' && !onTrips.has(p.id)).length
  const nextUp = [...next].map(countryName).sort()

  return (
    <section className="page trips">
      {loadFailed && (
        <p className="error" role="alert">
          Couldn't load your trips ({loadFailed}).{' '}
          <button type="button" className="btn-link" onClick={() => void reload()}>
            Try again
          </button>
        </p>
      )}
      {trip ? (
        <TripView
          key={trip.id}
          trip={trip}
          visits={visits}
          places={data.places}
          been={been.map((b) => b.country_code)}
          codeOf={codeOf}
          lockedReason={lockedReason}
          onVisit={setVisit}
          onEdit={() => setEditing({ trip, isNew: false })}
          onBack={() => navigate('/trips')}
        />
      ) : (
        <>
          <h1>Trips</h1>
          {id && loaded && <p role="status">That trip isn't here any more.</p>}
          {!data.trips ? (
            <p role="status">Trips need one more database step (P006_trips.sql).</p>
          ) : (
            <>
              {nextUp.length > 0 && (
                <p className="next-trip">
                  <strong>Next trip</strong>
                  <br />
                  {nextUp.join(', ')}
                </p>
              )}
              {loaded && !trips.length && <p className="muted">No trips yet. Start with one you remember well: a name and a few places is enough.</p>}
              {tripsByYear(trips).map((g) => (
                <section key={g.heading} aria-label={g.heading}>
                  <h2 className="trip-heading">{g.heading}</h2>
                  <ul className="trip-list">
                    {g.trips.map((t) => {
                      const stops = visits.filter((v) => v.trip_id === t.id)
                      const count = new Set(stops.map((v) => v.place_id)).size
                      return (
                        <li key={t.id}>
                          <button type="button" onClick={() => navigate(`/trips/${t.id}`)}>
                            <RouteThumb points={routeOf(t, visits, data.places).points} />
                            <span>
                              <strong>{t.name}</strong>
                              <span className="muted">
                                {[t.visited_on && formatWhen(t), `${count} ${count === 1 ? 'place' : 'places'}`].filter(Boolean).join(' · ')}
                              </span>
                              {peopleText(t) && <span className="muted">{peopleText(t)}</span>}
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
              {loaded && loose > 0 && trips.length > 0 && (
                <p className="muted small">
                  {loose} {loose === 1 ? "place isn't" : "places aren't"} on a trip yet.
                </p>
              )}
              {loaded && (
                <div className="trips-new">
                  <button type="button" className="btn btn-primary" disabled={!online} onClick={() => setEditing({ trip: newTrip(), isNew: true })}>
                    + New trip
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}

      {editing && (
        <TripEditor
          key={`edit-${editing.trip.id}`}
          trip={editing.trip}
          isNew={editing.isNew}
          places={data.places}
          visits={visits}
          known={known}
          lockedReason={lockedReason}
          onSave={saveTrip}
          onDelete={async () => {
            await removeTrip(editing.trip.id)
            navigate('/trips', { replace: true })
          }}
          onClose={(saved) => {
            setEditing(null)
            if (saved && editing.isNew) navigate(`/trips/${editing.trip.id}`)
          }}
        />
      )}
      {visit && (
        <VisitEditor
          key={`visit-${visit.id}`}
          visit={visit}
          isNew={false}
          placeName={data.places.find((p) => p.id === visit.place_id)?.name ?? ''}
          known={known}
          trips={data.trips}
          visits={visits}
          lockedReason={lockedReason}
          onSave={(v) => saveVisit(v, false)}
          onDelete={() => removeVisit(visit)}
          onClose={() => setVisit(null)}
        />
      )}
    </section>
  )
}
