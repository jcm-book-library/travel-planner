import { useState } from 'react'
import { formatWhen, formatYears } from '../../lib/dates'
import { countryText } from '../notes/CountryPicker'
import Sheet from '../notes/Sheet'
import { peopleText } from './logic'
import { PLACE_KIND_LABELS, type LogPlace, type Visit } from './types'

interface Props {
  place: LogPlace
  country: string | null
  /** Latest first, or null before P005_visits.sql has been run. */
  visits: Visit[] | null
  lockedReason: string | null
  onVisit: (v: Visit) => void
  onAdd: () => void
  onEdit: () => void
  onClose: () => void
}

/** Somewhere I've been: the latest visit, with all the others underneath. */
export default function PlaceView({ place, country, visits, lockedReason, onVisit, onAdd, onEdit, onClose }: Props) {
  const [expanded, setExpanded] = useState(false)
  const [latest, ...earlier] = visits ?? []
  const count = visits?.length ?? 0
  const about = place.times_about ?? 0
  const missing = about - count
  const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`)
  const been = missing > 0 ? `been about ${times(about)}` : count ? `been ${times(count)}` : ''

  return (
    <Sheet side label={place.name} onClose={onClose}>
      <div className="sheet-head">
        <button type="button" className="btn-link" onClick={onClose}>
          Close
        </button>
        <button type="button" className="btn-link" onClick={onEdit}>
          Edit place
        </button>
      </div>
      <h2 className="place-title">{place.name}</h2>
      <p className="muted place-line">
        {[country ? countryText(country) : PLACE_KIND_LABELS[place.kind], been].filter(Boolean).join(' · ')}
      </p>
      {place.note && <p className="keep-lines">{place.note}</p>}
      {lockedReason && <p role="status">{lockedReason}</p>}

      {!visits ? (
        <p role="status">
          {place.years.length > 0 && <>Been in {formatYears(place.years)}. </>}Visits need one more database step (P005_visits.sql).
        </p>
      ) : (
        <>
          {latest ? (
            <button type="button" className="latest-visit" onClick={() => onVisit(latest)}>
              <span className="latest-label">{latest.visited_on ? 'Latest visit' : 'A visit'}</span>
              <strong>{formatWhen(latest)}</strong>
              {peopleText(latest) && <span className="muted">{peopleText(latest)}</span>}
              {latest.note && <span className="keep-lines">{latest.note}</span>}
            </button>
          ) : (
            <p className="muted">No visits written down yet.</p>
          )}

          {earlier.length > 0 && (
            <>
              <h3 className="previous-head">
                <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                  <span>
                    Previous visits <span className="muted">{earlier.length}</span>
                  </span>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={expanded ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
                  </svg>
                </button>
              </h3>
              {expanded && (
                <ul className="card-list visit-list" aria-label="Previous visits">
                  {earlier.map((v) => (
                    <li key={v.id}>
                      <button type="button" onClick={() => onVisit(v)}>
                        <strong>{formatWhen(v)}</strong>
                        <span>
                          {peopleText(v)}
                          {v.note && <span className="muted keep-lines">{v.note}</span>}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          {missing > 0 && count > 0 && <p className="muted">{missing} more you haven't placed yet.</p>}

          <div className="sheet-foot">
            <button type="button" className="btn btn-primary" disabled={lockedReason !== null} onClick={onAdd}>
              + Add a visit
            </button>
          </div>
        </>
      )}
    </Sheet>
  )
}
