import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { isConfigured } from '../../lib/supabase'
import { useOnline } from '../notes/useOutbox'
import '../notes/notes.css'
import AddPlace from './AddPlace'
import BeenList from './BeenList'
import type { Found } from './cities'
import CountryCard from './CountryCard'
import GlobeMap, { type GlobeHandle, type Look } from './GlobeMap'
import LookSwitch from './LookSwitch'
import { pinnedNotes, splitUk, summary, wantedCodes } from './logic'
import PinPicker from './PinPicker'
import PlaceEditor from './PlaceEditor'
import type { LogPlace, Pin } from './types'
import { useGlobeData } from './useGlobeData'
import { countryAt, loadWorld, type World } from './world'

const LOOK_KEY = 'tp_globe_look'

function savedLook(): Look {
  try {
    return localStorage.getItem(LOOK_KEY) === 'satellite' ? 'satellite' : 'plain'
  } catch {
    return 'plain'
  }
}

const newPlace = (from: Partial<LogPlace>): LogPlace => ({
  id: crypto.randomUUID(),
  name: '',
  kind: 'city',
  country_code: null,
  lat: null,
  lng: null,
  years: [],
  note: null,
  ...from,
})
const fromPin = ({ label, ...pin }: Pin) => newPlace({ ...pin, name: label })
const fromSearch = ({ name, kind, country_code, lat, lng }: Found) => newPlace({ name, kind, country_code, lat, lng })

type Open =
  | { what: 'country'; code: string }
  | { what: 'place'; place: LogPlace; isNew: boolean }
  | { what: 'add'; country: string | null; added?: string }
  | { what: 'pin' }
  | { what: 'list'; find: boolean }
  | null

export default function GlobePage() {
  const { data, loaded, loadFailed, reload, setMark, savePlace, removePlace } = useGlobeData()
  const online = useOnline()
  const navigate = useNavigate()
  const globe = useRef<GlobeHandle>(null)
  const [look, setLook] = useState<Look>(savedLook)
  const [open, setOpen] = useState<Open>(null)

  // The shapes tell which part of the UK a pin is in. The map shows its own message if they won't load.
  const [world, setWorld] = useState<World | null>(null)
  useEffect(() => {
    loadWorld().then(setWorld, () => {})
  }, [])
  const codeOf = useCallback(
    (r: { country_code: string | null; lat: number | null; lng: number | null }) => {
      if (r.country_code !== 'GB' || !world || r.lat === null || r.lng === null) return r.country_code
      const at = countryAt(world, r.lng, r.lat)
      return at?.startsWith('GB-') ? at : 'GB'
    },
    [world],
  )

  const beenRows = useMemo(() => {
    const uk = data.items.find((i) => i.item_key === 'GB')?.id
    const pinned = data.places.map((p) => ({ country_code: codeOf(p) ?? '', years: p.years }))
    return splitUk(data.been, pinned, data.marks.some((m) => m.list_item_id === uk && m.state === 'been'))
  }, [data.been, data.places, data.items, data.marks, codeOf])
  const been = useMemo(() => beenRows.map((b) => b.country_code), [beenRows])
  const want = useMemo(() => wantedCodes(data.items, data.marks, beenRows), [data.items, data.marks, beenRows])
  const notes = useMemo(() => pinnedNotes(data.notes), [data.notes])
  const un = useMemo(() => new Set(data.items.filter((i) => i.extra.un).map((i) => i.item_key)), [data.items])

  const close = () => setOpen(null)
  // After saving a new place, go straight back to the search for the next one.
  const addCountry = useRef<string | null>(null)
  const saved = useRef<string | null>(null)
  const startAdding = (country: string | null) => {
    addCountry.current = country
    setOpen({ what: 'add', country })
  }
  const openNote = (id: string) => navigate('/notes', { state: { openNote: id } })
  const openPlace = (id: string) => {
    const place = data.places.find((p) => p.id === id)
    if (place) setOpen({ what: 'place', place, isNew: false })
  }
  const showCountry = (c: string) => {
    setOpen({ what: 'country', code: c })
    globe.current?.showCountry(c)
  }
  function chooseLook(next: Look) {
    setLook(next)
    try {
      localStorage.setItem(LOOK_KEY, next)
    } catch {
      // Private browsing: the choice just isn't remembered.
    }
  }

  const offlineReason = online ? null : "You're offline. Changes need a connection."
  const listMissing = isConfigured && loaded && !data.items.length
  const code = open?.what === 'country' ? open.code : null
  const item = code ? data.items.find((i) => i.item_key === code) : undefined
  const mark = item && data.marks.find((m) => m.list_item_id === item.id)

  return (
    <section className="page globe-page">
      <GlobeMap
        ref={globe}
        look={look}
        been={been}
        want={want}
        places={data.places}
        notes={notes}
        onCountry={(c) => setOpen({ what: 'country', code: c })}
        onPlace={openPlace}
        onNote={openNote}
      />

      <div className="globe-top">
        <h1>Globe</h1>
        {loaded && !listMissing && <p role="status">{summary(beenRows, un)}</p>}
        {listMissing && <p role="status">Country ticks need one more database step (S001_countries.sql).</p>}
        {loadFailed && (
          <p className="error" role="alert">
            Couldn't load your places.{' '}
            <button type="button" className="btn-link" onClick={() => void reload()}>
              Try again
            </button>
          </p>
        )}
      </div>

      <div className="globe-controls">
        {code ? (
          <CountryCard
            key={`${code}-${mark?.id ?? ''}-${mark?.years.join() ?? ''}`}
            code={code}
            been={beenRows.find((b) => b.country_code === code)}
            mark={mark}
            places={data.places.filter((p) => codeOf(p) === code)}
            notes={data.notes.filter((n) => codeOf(n) === code && n.status !== 'done' && n.status !== 'dropped')}
            lockedReason={offlineReason ?? (item ? null : loaded ? "Ticks aren't set up for this one yet." : 'Loading…')}
            onMark={(next) => (item ? setMark(item.id, mark, next) : Promise.resolve())}
            onCountry={showCountry}
            onAdd={() => startAdding(code)}
            onPlace={openPlace}
            onNote={openNote}
            onClose={close}
          />
        ) : (
          <>
            <div className="globe-row">
              <LookSwitch look={look} onChange={chooseLook} />
              <button type="button" className="chip" onClick={() => globe.current?.showWorld()}>
                Whole globe
              </button>
            </div>
            <div className="globe-row">
              <button type="button" className="btn btn-primary" onClick={() => setOpen({ what: 'list', find: true })}>
                Tick a country
              </button>
              <button type="button" className="btn" disabled={!online} onClick={() => startAdding(null)}>
                Add a city or place
              </button>
              <button type="button" className="btn" onClick={() => setOpen({ what: 'list', find: false })}>
                My list
              </button>
            </div>
          </>
        )}
      </div>

      {open?.what === 'pin' && (
        <PinPicker start={null} onClose={close} onUse={(pin) => setOpen({ what: 'place', place: fromPin(pin), isNew: true })} />
      )}
      {open?.what === 'add' && (
        <AddPlace
          country={open.country}
          added={open.added}
          places={data.places}
          onPick={(f) => setOpen({ what: 'place', place: fromSearch(f), isNew: true })}
          onOpen={openPlace}
          onPin={() => setOpen({ what: 'pin' })}
          onClose={close}
        />
      )}
      {open?.what === 'place' && (
        <PlaceEditor
          key={open.place.id}
          place={open.place}
          isNew={open.isNew}
          lockedReason={offlineReason}
          onSave={async (p) => {
            await savePlace(p, open.isNew)
            if (open.isNew) saved.current = p.name
          }}
          onDelete={() => removePlace(open.place.id)}
          onClose={() => {
            if (saved.current) setOpen({ what: 'add', country: addCountry.current, added: saved.current })
            else close()
            saved.current = null
          }}
        />
      )}
      {open?.what === 'list' && (
        <BeenList
          find={open.find}
          been={beenRows}
          want={want}
          places={data.places}
          codeOf={codeOf}
          onCountry={showCountry}
          onPlace={openPlace}
          onClose={close}
        />
      )}
    </section>
  )
}
