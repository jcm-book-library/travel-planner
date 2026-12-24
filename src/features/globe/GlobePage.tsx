import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { isConfigured } from '../../lib/supabase'
import { useOnline } from '../notes/useOutbox'
import '../notes/notes.css'
import BeenList from './BeenList'
import CountryCard from './CountryCard'
import GlobeMap, { type GlobeHandle, type Look } from './GlobeMap'
import LookSwitch from './LookSwitch'
import { pinnedNotes, summary, wantedCodes } from './logic'
import PinPicker from './PinPicker'
import PlaceEditor from './PlaceEditor'
import type { LogPlace, Pin } from './types'
import { useGlobeData } from './useGlobeData'

const LOOK_KEY = 'tp_globe_look'

function savedLook(): Look {
  try {
    return localStorage.getItem(LOOK_KEY) === 'satellite' ? 'satellite' : 'plain'
  } catch {
    return 'plain'
  }
}

const newPlace = (pin: Pin): LogPlace => ({
  id: crypto.randomUUID(),
  name: pin.label,
  kind: 'city',
  country_code: pin.country_code,
  lat: pin.lat,
  lng: pin.lng,
  years: [],
  note: null,
})

type Open =
  | { what: 'country'; code: string }
  | { what: 'place'; place: LogPlace; isNew: boolean }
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

  const been = useMemo(() => data.been.map((b) => b.country_code), [data.been])
  const want = useMemo(() => wantedCodes(data.items, data.marks, data.been), [data.items, data.marks, data.been])
  const notes = useMemo(() => pinnedNotes(data.notes), [data.notes])
  const un = useMemo(() => new Set(data.items.filter((i) => i.extra.un).map((i) => i.item_key)), [data.items])

  const close = () => setOpen(null)
  const openNote = (id: string) => navigate('/notes', { state: { openNote: id } })
  const openPlace = (id: string) => {
    const place = data.places.find((p) => p.id === id)
    if (place) setOpen({ what: 'place', place, isNew: false })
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
        {loaded && !listMissing && <p role="status">{summary(data.been, un)}</p>}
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
            been={data.been.find((b) => b.country_code === code)}
            mark={mark}
            places={data.places.filter((p) => p.country_code === code)}
            notes={data.notes.filter((n) => n.country_code === code && n.status !== 'done' && n.status !== 'dropped')}
            lockedReason={offlineReason ?? (item ? null : loaded ? "Ticks aren't set up for this one yet." : 'Loading…')}
            onMark={(next) => (item ? setMark(item.id, mark, next) : Promise.resolve())}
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
              <button type="button" className="btn" disabled={!online} onClick={() => setOpen({ what: 'pin' })}>
                Add a place
              </button>
              <button type="button" className="btn" onClick={() => setOpen({ what: 'list', find: false })}>
                My list
              </button>
            </div>
          </>
        )}
      </div>

      {open?.what === 'pin' && (
        <PinPicker start={null} onClose={close} onUse={(pin) => setOpen({ what: 'place', place: newPlace(pin), isNew: true })} />
      )}
      {open?.what === 'place' && (
        <PlaceEditor
          key={open.place.id}
          place={open.place}
          isNew={open.isNew}
          lockedReason={offlineReason}
          onSave={(p) => savePlace(p, open.isNew)}
          onDelete={() => removePlace(open.place.id)}
          onClose={close}
        />
      )}
      {open?.what === 'list' && (
        <BeenList
          find={open.find}
          been={data.been}
          want={want}
          places={data.places}
          onCountry={(c) => {
            setOpen({ what: 'country', code: c })
            globe.current?.showCountry(c)
          }}
          onPlace={openPlace}
          onClose={close}
        />
      )}
    </section>
  )
}
