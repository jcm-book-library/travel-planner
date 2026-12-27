import { useEffect, useMemo, useState } from 'react'
import { countryName, TICKABLE } from '../../lib/countries'
import { searchEverywhere, type Hit } from '../../lib/geocode'
import { countryText } from '../notes/CountryPicker'
import Sheet from '../notes/Sheet'
import { fold, loadCities, searchCities, type CityList, type Found } from './cities'
import type { LogPlace, PlaceKind } from './types'

interface Props {
  /** Search only here when adding from a country. */
  country: string | null
  /** The place just saved, if this is for the next one. */
  added?: string
  places: LogPlace[]
  onPick: (f: Found) => void
  /** Left out when only a place will do. */
  onCountry?: (code: string) => void
  onOpen: (id: string) => void
  onPin: () => void
  onClose: () => void
}

const KINDS: Record<string, PlaceKind> = {
  city: 'city', town: 'town', village: 'town', hamlet: 'town', stadium: 'venue', pitch: 'venue', sports_centre: 'venue',
  theatre: 'venue', peak: 'nature', beach: 'nature', national_park: 'nature', nature_reserve: 'nature', waterfall: 'nature',
  water: 'nature', attraction: 'site', museum: 'site', monument: 'site', castle: 'site', archaeological_site: 'site',
}
const asFound = ({ type, ...hit }: Hit): Found => ({ ...hit, kind: KINDS[type] ?? 'other' })

/** Type a name, tap it. The pin and country fill themselves in. */
export default function AddPlace({ country, added, places, onPick, onCountry, onOpen, onPin, onClose }: Props) {
  const [limit, setLimit] = useState(country)
  const [text, setText] = useState('')
  const [list, setList] = useState<CityList | null>(null)
  const [listFailed, setListFailed] = useState(false)
  const [wide, setWide] = useState<Found[] | 'busy' | 'failed' | null>(null)
  const code = limit?.slice(0, 2) ?? null

  useEffect(() => {
    let active = true
    loadCities().then(
      (l) => active && setList(l),
      () => active && setListFailed(true),
    )
    return () => {
      active = false
    }
  }, [])

  const near = useMemo(() => (list ? searchCities(list, text, code) : []), [list, text, code])
  const countries = useMemo(() => {
    const q = fold(text.trim())
    if (!onCountry || limit || q.length < 2) return []
    const named = TICKABLE.map(([c]) => ({ code: c, name: fold(countryName(c)) }))
    const starts = named.filter((c) => c.name.startsWith(q))
    return [...starts, ...named.filter((c) => c.name.includes(` ${q}`))].slice(0, 4)
  }, [text, limit, onCountry])
  const typed = text.trim().length > 1
  const known = (f: Found) => places.find((p) => p.country_code === f.country_code && fold(p.name) === fold(f.name))

  async function searchWide() {
    setWide('busy')
    const hits = await searchEverywhere(text.trim(), code)
    setWide(hits ? hits.map(asFound) : 'failed')
  }

  const row = (f: Found, i: number) => {
    const have = known(f)
    return (
      <li key={`${f.name}-${f.lat}-${f.lng}-${i}`}>
        <button type="button" onClick={() => (have ? onOpen(have.id) : onPick(f))}>
          {f.name}{' '}
          <span className="muted">
            {[f.region, f.country_code && countryName(f.country_code)].filter(Boolean).join(', ')}
            {have && ' · already added'}
          </span>
        </button>
      </li>
    )
  }

  return (
    <Sheet label={onCountry ? 'Add a country, city or place' : 'Add a place'} onClose={onClose}>
      <div className="sheet-head">
        <button type="button" className="btn-link" onClick={onClose}>
          Close
        </button>
      </div>
      {added && <p role="status">✓ Added {added}. Add another?</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (typed && wide !== 'busy') void searchWide()
        }}
      >
        <input
          className="field"
          type="search"
          aria-label={onCountry ? 'Country, city or place name' : 'City or place name'}
          placeholder={onCountry ? 'Type a country, city or town…' : 'Type a city or town…'}
          autoFocus
          autoComplete="off"
          enterKeyHint="search"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setWide(null)
          }}
        />
        {limit && (
          <button type="button" className="chip" onClick={() => setLimit(null)}>
            Only in {countryText(limit.slice(0, 2))} ×
          </button>
        )}
        {listFailed && <p className="error">Couldn't load the city list. You can still search everywhere.</p>}
        {countries.length > 0 && (
          <ul className="card-list" aria-label="Countries">
            {countries.map((c) => (
              <li key={c.code}>
                <button type="button" onClick={() => onCountry?.(c.code)}>
                  {countryText(c.code)} <span className="muted">country</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <ul className="card-list" aria-label="Cities and towns">
          {near.map(row)}
        </ul>

        {typed && (
          <>
            <p className="muted small add-hint">Can't see it? Search everywhere for villages, sights and stadiums.</p>
            <button type="submit" className="btn" disabled={wide === 'busy'}>
              {wide === 'busy' ? 'Searching…' : `Search everywhere for “${text.trim()}”`}
            </button>
          </>
        )}
      </form>
      {wide === 'failed' && (
        <p className="error" role="alert">
          Couldn't search just now. Try again, or drop a pin.
        </p>
      )}
      {Array.isArray(wide) && (
        <ul className="card-list" aria-label="Found everywhere">
          {wide.map(row)}
          {!wide.length && <li className="muted">Nothing found. Check the spelling, or drop a pin.</li>}
        </ul>
      )}

      <button type="button" className="btn-link" onClick={onPin}>
        Drop a pin on the map instead
      </button>
      <p className="muted small">
        Cities from <a href="https://www.geonames.org" target="_blank" rel="noreferrer">GeoNames</a> (CC BY 4.0). Wider search ©{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors.
      </p>
    </Sheet>
  )
}
