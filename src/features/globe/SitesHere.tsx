import type { Site } from './types'

interface Props {
  sites: Site[]
  seen: ReadonlySet<string>
  back: boolean
  onSite: (s: Site) => void
  onClose: () => void
}

/** Sites too close together to tap one by one, as a list. */
export default function SitesHere({ sites, seen, back, onSite, onClose }: Props) {
  return (
    <section className="country-card" aria-label="UNESCO sites here">
      <div className="card-head">
        <h2>
          <span className="swatch swatch-unesco" /> {sites.length} UNESCO sites here
        </h2>
        <button type="button" className="btn-link" onClick={onClose}>
          {back ? 'Back' : 'Close'}
        </button>
      </div>
      <ul className="card-list">
        {sites.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => onSite(s)}>
              {s.name} {seen.has(s.id) && <span className="muted">✓ been</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
