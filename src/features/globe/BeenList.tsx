import { useState } from 'react'
import { countryName } from '../../lib/countries'
import { formatYears } from '../../lib/dates'
import { CountryList, countryText } from '../notes/CountryPicker'
import Sheet from '../notes/Sheet'
import type { BeenCountry, LogPlace } from './types'

interface Props {
  been: BeenCountry[]
  want: string[]
  next: string[]
  unable: string[]
  places: LogPlace[]
  /** Country of a place, with the UK split when the pin tells. */
  codeOf: (p: LogPlace) => string | null
  /** World Heritage sites seen, out of how many. */
  sites: { seen: number; total: number }
  onSites: () => void
  onCountry: (code: string) => void
  onPlace: (id: string) => void
  onClose: () => void
}

/** The globe as lists: countries, then places, years beside each. Also the way to tick without the map. */
export default function BeenList({ been, want, next, unable, places, codeOf, sites, onSites, onCountry, onPlace, onClose }: Props) {
  const [finding, setFinding] = useState(false)
  const back = () => setFinding(false)
  const byName = (a: string, b: string) => countryName(a).localeCompare(countryName(b))
  const row = (code: string, detail: string) => (
    <li key={code}>
      <button type="button" onClick={() => onCountry(code)}>
        {countryText(code)} <span className="muted">{detail}</span>
      </button>
    </li>
  )

  if (finding) {
    return (
      <Sheet side key="find" label="Find a country" onClose={back}>
        <div className="sheet-head">
          <button type="button" className="btn-link" onClick={back}>
            Back
          </button>
        </div>
        <CountryList splitUk onPick={(code) => code && onCountry(code)} />
      </Sheet>
    )
  }

  return (
    <Sheet side key="list" label="My list" onClose={onClose}>
      <div className="sheet-head">
        <button type="button" className="btn-link" onClick={onClose}>
          Close
        </button>
      </div>
      <button type="button" className="btn" onClick={() => setFinding(true)}>
        Find a country to tick
      </button>
      {sites.total > 0 && (
        <button type="button" className="btn" onClick={onSites}>
          <span className="swatch swatch-unesco" /> UNESCO sites: {sites.seen} of {sites.total.toLocaleString('en-AU')}
        </button>
      )}

      {next.length > 0 && (
        <>
          <h2 className="group-title">
            <span className="swatch swatch-next" /> Next trip ({next.length})
          </h2>
          <ul className="card-list">{[...next].sort(byName).map((c) => row(c, ''))}</ul>
        </>
      )}

      <h2 className="group-title"><span className="swatch swatch-been" /> Countries I've been to ({been.length})</h2>
      {!been.length && <p className="muted">None yet. Tap + Add to tick a country or add a place.</p>}
      <ul className="card-list">
        {[...been]
          .sort((a, b) => byName(a.country_code, b.country_code))
          .map((b) => row(b.country_code, b.country_code === 'GB' ? 'which part?' : formatYears(b.years)))}
      </ul>

      <h2 className="group-title">Places ({places.length})</h2>
      <ul className="card-list">
        {places.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => onPlace(p.id)}>
              {p.name}{' '}
              <span className="muted">
                {[countryName(codeOf(p)), formatYears(p.years)].filter(Boolean).join(' · ')}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {want.length > 0 && (
        <>
          <h2 className="group-title">
            <span className="swatch swatch-want" /> Want to go ({want.length})
          </h2>
          <ul className="card-list">{[...want].sort(byName).map((c) => row(c, ''))}</ul>
        </>
      )}

      {unable.length > 0 && (
        <>
          <h2 className="group-title">
            <span className="swatch swatch-unable" /> Unable to go ({unable.length})
          </h2>
          <ul className="card-list">{[...unable].sort(byName).map((c) => row(c, ''))}</ul>
        </>
      )}
    </Sheet>
  )
}
