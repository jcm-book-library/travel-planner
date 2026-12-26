import { useState } from 'react'
import { countryName } from '../../lib/countries'
import { countryText } from '../notes/CountryPicker'
import Sheet from '../notes/Sheet'
import type { CountrySites } from './logic'
import type { Site } from './types'

interface Props {
  /** One country's sites, or null for the list of countries. */
  country: string | null
  byCountry: Map<string, CountrySites>
  /** Countries I've been to: they come first. */
  been: string[]
  seen: ReadonlySet<string>
  total: number
  lockedReason: string | null
  onCountry: (code: string | null) => void
  onTick: (s: Site) => Promise<void>
  onSite: (s: Site) => void
  onClose: () => void
}

/** UNESCO sites to go down and tick, a country at a time. */
export default function SiteList({ country, byCountry, been, seen, total, lockedReason, onCountry, onTick, onSite, onClose }: Props) {
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set())
  const [failed, setFailed] = useState<string | null>(null)

  async function tick(s: Site) {
    setSaving((ids) => new Set(ids).add(s.id))
    setFailed(null)
    try {
      await onTick(s)
    } catch {
      setFailed(`Couldn't save ${s.name}. Try again.`)
    }
    setSaving((ids) => new Set([...ids].filter((id) => id !== s.id)))
  }

  const here = country ? byCountry.get(country) : undefined
  const all = [...byCountry.values()].sort((a, b) => countryName(a.code).localeCompare(countryName(b.code)))
  const group = (title: string, rows: CountrySites[]) =>
    rows.length > 0 && (
      <>
        <h2 className="group-title">{title}</h2>
        <ul className="card-list">
          {rows.map((c) => (
            <li key={c.code}>
              <button type="button" onClick={() => onCountry(c.code)}>
                {countryText(c.code)}{' '}
                <span className="muted">
                  {c.seen} of {c.sites.length}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </>
    )

  return (
    <Sheet side label={country ? `UNESCO sites in ${countryName(country)}` : 'UNESCO sites'} onClose={onClose}>
      <div className="sheet-head">
        {country && (
          <button type="button" className="btn-link" onClick={() => onCountry(null)}>
            All countries
          </button>
        )}
        <button type="button" className="btn-link" onClick={onClose}>
          Close
        </button>
      </div>
      {lockedReason && <p role="status">{lockedReason}</p>}
      {failed && (
        <p className="error" role="alert">
          {failed}
        </p>
      )}
      {country ? (
        <>
          <h2 className="group-title">
            {countryText(country)}{' '}
            <span className="muted">
              {here?.seen ?? 0} of {here?.sites.length ?? 0}
            </span>
          </h2>
          <ul className="card-list site-list">
            {here?.sites.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => onSite(s)}>
                  {s.name}
                </button>
                <button
                  type="button"
                  className="site-tick"
                  aria-label={`Been to ${s.name}`}
                  aria-pressed={seen.has(s.id)}
                  disabled={lockedReason !== null || saving.has(s.id)}
                  onClick={() => void tick(s)}
                >
                  {seen.has(s.id) ? '✓ Been' : 'Been'}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <h2 className="group-title">
            <span className="swatch swatch-unesco" /> UNESCO sites{' '}
            <span className="muted">
              {seen.size} of {total.toLocaleString('en-AU')}
            </span>
          </h2>
          {group("Countries I've been to", all.filter((c) => been.includes(c.code)))}
          {group('Everywhere else', all.filter((c) => !been.includes(c.code)))}
        </>
      )}
      <p className="small muted">
        Sites from the{' '}
        <a href="https://data.unesco.org/explore/dataset/whc001/" target="_blank" rel="noreferrer">
          UNESCO World Heritage List
        </a>
        , shortened,{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="license noreferrer">
          CC BY-SA 4.0
        </a>
        .
      </p>
    </Sheet>
  )
}
