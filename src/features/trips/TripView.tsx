import { lazy, Suspense, useMemo } from 'react'
import { countryName } from '../../lib/countries'
import { formatWhen } from '../../lib/dates'
import { peopleText } from '../globe/logic'
import type { LogPlace, Trip, Visit } from '../globe/types'
import { peopleOf, routeOf, stopsOf } from './logic'

// Brings the map library with it, so the list of trips opens without waiting.
const GlobeMap = lazy(() => import('../globe/GlobeMap'))
const NOTHING: never[] = []

interface Props {
  trip: Trip
  visits: Visit[]
  places: LogPlace[]
  been: string[]
  codeOf: (p: LogPlace) => string | null
  lockedReason: string | null
  onVisit: (v: Visit) => void
  onEdit: () => void
  onBack: () => void
}

/** One trip: the route, then the people, then the stops. */
export default function TripView({ trip, visits, places, been, codeOf, lockedReason, onVisit, onEdit, onBack }: Props) {
  const stops = useMemo(
    () =>
      stopsOf(visits, trip.id).flatMap((visit) => {
        const place = places.find((p) => p.id === visit.place_id)
        return place ? [{ visit, place }] : []
      }),
    [visits, trip.id, places],
  )
  const route = useMemo(() => routeOf(trip, visits, places), [trip, visits, places])
  const routes = useMemo(() => [route], [route])
  // Somewhere I came back to is one dot with both numbers.
  const dots = useMemo(() => {
    const byPlace = new Map<string, { place: LogPlace; numbers: number[] }>()
    stops.forEach(({ place }, i) => {
      const dot = byPlace.get(place.id) ?? { place, numbers: [] }
      dot.numbers.push(i + 1)
      byPlace.set(place.id, dot)
    })
    return [...byPlace.values()].flatMap(({ place, numbers }) =>
      place.lat === null || place.lng === null ? [] : [{ id: place.id, lat: place.lat, lng: place.lng, label: `${numbers.join(', ')}. ${place.name}` }],
    )
  }, [stops])
  const countries = new Set(stops.map((s) => codeOf(s.place)).filter(Boolean)).size
  const facts = [formatWhen(trip), countries > 0 && `${countries} ${countries === 1 ? 'country' : 'countries'}`, trip.purpose]

  return (
    <article className="trip-page">
      {route.points.length > 0 && (
        <div className="trip-map" role="img" aria-label={`Route: ${stops.map((s) => s.place.name).join(', ')}`}>
          <Suspense fallback={null}>
            <GlobeMap
              key={route.points.map((p) => `${p.lng},${p.lat}`).join(' ')}
              look="plain"
              layer="trips"
              been={been}
              want={NOTHING}
              next={NOTHING}
              unable={NOTHING}
              places={NOTHING}
              notes={NOTHING}
              routes={routes}
              stops={dots}
              only={route.points}
            />
          </Suspense>
        </div>
      )}
      <div className="sheet-head trip-head">
        <button type="button" className="btn-link" onClick={onBack}>
          ‹ All trips
        </button>
        <button type="button" className="btn-link" onClick={onEdit}>
          Edit trip
        </button>
      </div>
      <h1 className="place-title">{trip.name}</h1>
      <p className="muted place-line">{facts.filter(Boolean).join(' · ')}</p>
      {lockedReason && <p role="status">{lockedReason}</p>}

      <h2 className="trip-heading">Who was there</h2>
      {peopleText(trip) ? (
        <ul className="people" aria-label="Who was there">
          {trip.people?.map((n) => <li key={n}>{n}</li>)}
          {trip.others ? <li>{trip.people?.length ? `+ ${trip.others} ${trip.others === 1 ? 'other' : 'others'}` : peopleText(trip)}</li> : !trip.people?.length && <li>On my own</li>}
        </ul>
      ) : (
        <p className="muted">Not written down yet.</p>
      )}

      <h2 className="trip-heading">The route</h2>
      {!stops.length && <p className="muted">No stops yet. Tap Edit trip to add them.</p>}
      <ol className="route-list route-stops" aria-label="Stops">
        {stops.map(({ visit, place }, i) => {
          const own = visit.people !== null || visit.others !== null
          return (
            <li key={visit.id}>
              <button type="button" onClick={() => onVisit(visit)}>
                <span className="route-number">{i + 1}</span>
                <span className="route-name">
                  <span>
                    {place.name} <span className="muted">{countryName(codeOf(place))}</span>
                  </span>
                  {(own || visit.date_kind === 'day' || visit.date_kind === 'month') && (
                    <span className="muted small">
                      {[(visit.date_kind === 'day' || visit.date_kind === 'month') && formatWhen(visit), own && peopleText(peopleOf(visit, trip))].filter(Boolean).join(' · ')}
                    </span>
                  )}
                  {visit.note && <span className="keep-lines">{visit.note}</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </article>
  )
}
