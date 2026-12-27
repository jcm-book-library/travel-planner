import { formatWhen } from '../../lib/dates'
import type { Trip } from '../globe/types'

interface Props {
  trips: Trip[]
  onTrip: (id: string) => void
  onClose: () => void
}

/** Trips whose lines share the spot that was tapped. */
export default function TripsHere({ trips, onTrip, onClose }: Props) {
  return (
    <section className="country-card" aria-label="Trips here">
      <div className="card-head">
        <h2>
          <span className="swatch swatch-trips" /> {trips.length} trips here
        </h2>
        <button type="button" className="card-close" aria-label="Close" onClick={onClose}>
          ✕
        </button>
      </div>
      <ul className="card-list">
        {trips.map((t) => (
          <li key={t.id}>
            <button type="button" onClick={() => onTrip(t.id)}>
              {t.name} <span className="muted">{formatWhen(t)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
