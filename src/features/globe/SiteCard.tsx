import { useState } from 'react'
import { countryText } from '../notes/CountryPicker'
import type { Mark, Site } from './types'

interface Props {
  site: Site
  mark: Mark | undefined
  lockedReason: string | null
  onMark: (state: 'been' | 'want' | 'none') => Promise<void>
  /** Opens the list of sites in that country. */
  onCountry: (code: string) => void
  /** Closing goes back to the country in focus. */
  back: boolean
  onClose: () => void
}

const KINDS = { cultural: 'Cultural', natural: 'Natural', mixed: 'Cultural and natural' }

export default function SiteCard({ site, mark, lockedReason, onMark, onCountry, back, onClose }: Props) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const locked = lockedReason !== null || busy
  const { countries, inscribed, category, danger } = site.extra

  async function toggle(state: 'been' | 'want') {
    setBusy(true)
    setFailed(false)
    try {
      await onMark(mark?.state === state ? 'none' : state)
    } catch {
      setFailed(true)
    }
    setBusy(false)
  }

  return (
    <section className="country-card" aria-label="UNESCO site">
      <div className="card-head">
        <div>
          <h2>{site.name}</h2>
          <p className="muted">
            {KINDS[category]} · World Heritage since {inscribed}
            {danger && ' · on the danger list'}
          </p>
        </div>
        <button type="button" className="btn-link" onClick={onClose}>
          {back ? 'Back' : 'Close'}
        </button>
      </div>
      {lockedReason && <p className="small">{lockedReason}</p>}
      {failed && (
        <p className="error" role="alert">
          Couldn't save that. Try again.
        </p>
      )}
      <div className="globe-row" role="group" aria-label="Tick this site">
        <button type="button" className="btn tick-site" aria-pressed={mark?.state === 'been'} disabled={locked} onClick={() => void toggle('been')}>
          {mark?.state === 'been' ? '✓ Been' : 'Been'}
        </button>
        {mark?.state !== 'been' && (
          <button type="button" className="btn tick-want" aria-pressed={mark?.state === 'want'} disabled={locked} onClick={() => void toggle('want')}>
            {mark?.state === 'want' ? '✓ Want to go' : 'Want to go'}
          </button>
        )}
      </div>
      <ul className="card-list">
        {countries.map((c) => (
          <li key={c}>
            <button type="button" onClick={() => onCountry(c)}>
              {countryText(c)} <span className="muted">all its sites</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="small">
        <a href={`https://whc.unesco.org/en/list/${site.item_key}`} target="_blank" rel="noreferrer">
          About this site
        </a>
      </p>
    </section>
  )
}
