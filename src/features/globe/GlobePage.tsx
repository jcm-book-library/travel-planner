import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { isConfigured } from '../../lib/supabase'
import { useOnline } from '../notes/useOutbox'
import '../notes/notes.css'
import AddPlace from './AddPlace'
import BeenList from './BeenList'
import CountryCard from './CountryCard'
import GlobeMap, { type GlobeHandle, type Look } from './GlobeMap'
import LayerDots, { type Layer } from './LayerDots'
import LookButton from './LookButton'
import { changeMark, knownPeople, pinnedNotes, visitsTo } from './logic'
import PinPicker from './PinPicker'
import PlaceEditor from './PlaceEditor'
import PlaceView from './PlaceView'
import SiteCard from './SiteCard'
import SiteList from './SiteList'
import SitesHere from './SitesHere'
import { routeOf } from '../trips/logic'
import TripsHere from '../trips/TripsHere'
import type { LogPlace, Site, Visit } from './types'
import { useBeen } from './useBeen'
import { fromPin, fromSearch } from './newPlace'
import { newVisit, useGlobeData } from './useGlobeData'
import { useSites } from './useSites'
import VisitEditor from './VisitEditor'

const LOOK_KEY = 'tp_globe_look'
const VIEW_KEY = 'tp_globe_view'

// Private browsing can refuse storage: the choice just isn't remembered.
function recall(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Fine without it.
  }
}

type Open =
  | { what: 'country'; code: string }
  | { what: 'view'; id: string }
  | { what: 'visit'; visit: Visit; isNew: boolean }
  | { what: 'place'; place: LogPlace; isNew: boolean }
  | { what: 'add'; country: string | null; added?: string }
  | { what: 'pin' }
  | { what: 'list' }
  | { what: 'sites'; country: string | null }
  // `country` is the one in focus, to go back to.
  | { what: 'site'; id: string; country: string | null }
  | { what: 'trips'; ids: string[] }
  | { what: 'spot'; ids: string[]; country: string | null }
  | null

export default function GlobePage() {
  const { data, loaded, loadFailed, reload, setMark, savePlace, removePlace, saveVisit, removeVisit } = useGlobeData()
  const online = useOnline()
  const navigate = useNavigate()
  const globe = useRef<GlobeHandle>(null)
  const [look, setLook] = useState<Look>(() => (recall(LOOK_KEY) === 'satellite' ? 'satellite' : 'plain'))
  const [flat, setFlat] = useState(() => recall(VIEW_KEY) === 'map')
  const [layer, setLayer] = useState<Layer | null>(null)
  const [open, setOpen] = useState<Open>(null)

  const { been: beenRows, want, next, unable, counts, codeOf } = useBeen(data)
  const been = useMemo(() => beenRows.map((b) => b.country_code), [beenRows])
  const towns = data.places.filter((p) => p.kind === 'city' || p.kind === 'town').length
  const notes = useMemo(() => pinnedNotes(data.notes), [data.notes])

  const { sites, seen, wanted, byCountry, markOf } = useSites(data.marks)
  const site = open?.what === 'site' ? sites.find((s) => s.id === open.id) : undefined
  const markSite = (s: Site, state: 'been' | 'want' | 'none') => setMark(s.id, markOf(s.id), changeMark(markOf(s.id), { state }))

  const trips = data.trips ?? []
  const routes = useMemo(() => (data.trips ?? []).map((t) => routeOf(t, data.visits ?? [], data.places)), [data.trips, data.visits, data.places])
  const openTrip = (id: string) => navigate(`/trips/${id}`)
  const tapTrips = (ids: string[]) => (ids.length === 1 ? openTrip(ids[0]) : setOpen({ what: 'trips', ids }))

  const close = () => setOpen(null)
  // After saving a new place, go straight back to the search for the next one.
  const addCountry = useRef<string | null>(null)
  const saved = useRef<string | null>(null)
  const startAdding = (country: string | null) => {
    addCountry.current = country
    setOpen({ what: 'add', country })
  }
  const openNote = (id: string) => navigate('/notes', { state: { openNote: id } })
  const openPlace = (id: string) => setOpen({ what: 'view', id })
  const viewing = open?.what === 'view' ? data.places.find((p) => p.id === open.id) : undefined
  const showCountry = (c: string) => {
    setOpen({ what: 'country', code: c })
    globe.current?.showCountry(c)
  }
  function chooseLook(next: Look) {
    setLook(next)
    remember(LOOK_KEY, next)
  }
  function chooseView(map: boolean) {
    setFlat(map)
    remember(VIEW_KEY, map ? 'map' : 'globe')
  }

  const focus = open?.what === 'country' ? open.code : open?.what === 'site' || open?.what === 'spot' || open?.what === 'sites' ? open.country : null
  const backToCountry = () => setOpen(focus ? { what: 'country', code: focus } : null)
  function tapSites(ids: string[]) {
    // Stay on the country being looked at, unless the tap was on a site somewhere else.
    const here = sites.filter((s) => ids.includes(s.id))
    const country = focus && here.some((s) => s.extra.countries.includes(focus) || (focus === 'GB' && s.extra.countries.some((c) => c.startsWith('GB-')))) ? focus : null
    setOpen(ids.length === 1 ? { what: 'site', id: ids[0], country } : { what: 'spot', ids, country })
  }

  const offlineReason = online ? null : "You're offline. Changes need a connection."
  const listMissing = isConfigured && loaded && !data.items.length
  const code = open?.what === 'country' ? open.code : null
  const item = code ? data.items.find((i) => i.item_key === code) : undefined
  const mark = item && data.marks.find((m) => m.list_item_id === item.id)

  return (
    <section className={['page globe-page', flat && 'is-flat', (code || site || open?.what === 'spot' || open?.what === 'trips') && 'has-card'].filter(Boolean).join(' ')}>
      <GlobeMap
        ref={globe}
        look={flat ? 'plain' : look}
        flat={flat}
        layer={layer}
        focus={focus}
        been={been}
        want={want}
        next={next}
        unable={unable}
        places={data.places}
        notes={notes}
        sites={sites}
        seen={seen}
        wanted={wanted}
        routes={routes}
        onRoutes={tapTrips}
        onSites={tapSites}
        onCountry={showCountry}
        onPlace={openPlace}
        onNote={openNote}
      />

      <div className="globe-top">
        <h1 className="view-switch">
          <button type="button" aria-pressed={!flat} onClick={() => chooseView(false)}>
            Globe
          </button>
          <button type="button" aria-pressed={flat} onClick={() => chooseView(true)}>
            Map
          </button>
        </h1>
        {loaded && !listMissing && (
          <dl className="globe-counts">
            <dt>Countries</dt>
            <dd>{counts.countries}</dd>
            <dt>Territories</dt>
            <dd>{counts.territories}</dd>
            <dt>Cities &amp; towns</dt>
            <dd>{towns}</dd>
            {sites.length > 0 && (
              <>
                <dt>UNESCO sites</dt>
                <dd>{seen.size}</dd>
              </>
            )}
          </dl>
        )}
        {listMissing && <p role="status">Country ticks need one more database step (S001_countries.sql).</p>}
        {loadFailed && (
          <p className="error" role="alert">
            Couldn't load your places ({loadFailed}).{' '}
            <button type="button" className="btn-link" onClick={() => void reload()}>
              Try again
            </button>
          </p>
        )}
      </div>

      <div className="globe-tools">
        {!flat && <LookButton look={look} onChange={chooseLook} />}
        <button type="button" className="round-btn" aria-label="Recentre" title="Recentre" onClick={() => globe.current?.showWorld()}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="6" />
            <circle cx="12" cy="12" r="1.5" fill="currentColor" />
            <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
          </svg>
        </button>
      </div>

      <div className="globe-controls">
        {site ? (
          <SiteCard
            key={site.id}
            site={site}
            mark={markOf(site.id)}
            lockedReason={offlineReason}
            onMark={(state) => markSite(site, state)}
            onCountry={(c) => setOpen({ what: 'sites', country: c })}
            back={focus !== null}
            onClose={backToCountry}
          />
        ) : open?.what === 'spot' ? (
          <SitesHere
            sites={sites.filter((s) => open.ids.includes(s.id))}
            seen={seen}
            back={focus !== null}
            onSite={(s) => setOpen({ what: 'site', id: s.id, country: focus })}
            onClose={backToCountry}
          />
        ) : open?.what === 'trips' ? (
          <TripsHere trips={trips.filter((t) => open.ids.includes(t.id))} onTrip={openTrip} onClose={close} />
        ) : code ? (
          <CountryCard
            key={`${code}-${mark?.id ?? ''}-${mark?.years.join() ?? ''}`}
            code={code}
            been={beenRows.find((b) => b.country_code === code)}
            mark={mark}
            places={data.places.filter((p) => codeOf(p) === code)}
            notes={data.notes.filter((n) => codeOf(n) === code && n.status !== 'done' && n.status !== 'dropped')}
            lockedReason={offlineReason ?? (item ? null : loaded ? "Ticks aren't set up for this one yet." : 'Loading…')}
            onMark={(next) => (item ? setMark(item.id, mark, next) : Promise.resolve())}
            sites={byCountry.get(code)}
            onSites={() => setOpen({ what: 'sites', country: code })}
            onCountry={showCountry}
            onAdd={() => startAdding(code)}
            onPlace={openPlace}
            onNote={openNote}
            onClose={close}
          />
        ) : (
          <>
            <LayerDots
              layer={layer}
              counts={{ been: counts.countries + counts.territories, next: next.length, want: want.length, unable: unable.length, unesco: seen.size, trips: trips.length }}
              sites={sites.length}
              onChange={(l) => {
                setLayer(l)
                // Turn to where they are.
                if (l === 'trips') globe.current?.showRoutes()
              }}
            />
            <div className="globe-row">
              <button type="button" className="btn btn-primary" onClick={() => startAdding(null)}>
                + Add
              </button>
              <button type="button" className="btn" onClick={() => setOpen({ what: 'list' })}>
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
          onCountry={showCountry}
          onOpen={openPlace}
          onPin={() => setOpen({ what: 'pin' })}
          onClose={close}
        />
      )}
      {viewing && (
        <PlaceView
          key={viewing.id}
          place={viewing}
          country={codeOf(viewing)}
          visits={data.visits && visitsTo(data.visits, viewing.id, trips)}
          trips={trips}
          onTrip={openTrip}
          lockedReason={offlineReason}
          onVisit={(visit) => setOpen({ what: 'visit', visit, isNew: false })}
          onAdd={() => setOpen({ what: 'visit', visit: newVisit(viewing.id), isNew: true })}
          onEdit={() => setOpen({ what: 'place', place: viewing, isNew: false })}
          onClose={close}
        />
      )}
      {open?.what === 'visit' && (
        <VisitEditor
          key={open.visit.id}
          visit={open.visit}
          isNew={open.isNew}
          placeName={data.places.find((p) => p.id === open.visit.place_id)?.name ?? ''}
          known={knownPeople([...(data.visits ?? []), ...trips])}
          trips={data.trips}
          visits={data.visits ?? []}
          lockedReason={offlineReason}
          onSave={(v) => saveVisit(v, open.isNew)}
          onDelete={() => removeVisit(open.visit)}
          onClose={() => openPlace(open.visit.place_id)}
        />
      )}
      {open?.what === 'place' && (
        <PlaceEditor
          key={open.place.id}
          place={open.place}
          isNew={open.isNew}
          hasVisits={data.visits !== null}
          lockedReason={offlineReason}
          onSave={async (p) => {
            await savePlace(p, open.isNew)
            if (open.isNew) saved.current = p.name
          }}
          onDelete={() => removePlace(open.place.id)}
          onClose={() => {
            if (saved.current) setOpen({ what: 'add', country: addCountry.current, added: saved.current })
            else if (!open.isNew) openPlace(open.place.id) // gone if it was just deleted
            else close()
            saved.current = null
          }}
        />
      )}
      {open?.what === 'sites' && (
        <SiteList
          key={open.country ?? 'all'}
          country={open.country}
          byCountry={byCountry}
          been={been}
          seen={seen}
          total={sites.length}
          lockedReason={offlineReason}
          onCountry={(c) => setOpen({ what: 'sites', country: c })}
          onTick={(s) => markSite(s, seen.has(s.id) ? 'none' : 'been')}
          onSite={(s) => {
            setOpen({ what: 'site', id: s.id, country: open.country })
            globe.current?.showPoint(s)
          }}
          onClose={close}
        />
      )}
      {open?.what === 'list' && (
        <BeenList
          been={beenRows}
          want={want}
          next={next}
          unable={unable}
          places={data.places}
          codeOf={codeOf}
          sites={{ seen: seen.size, total: sites.length }}
          onSites={() => setOpen({ what: 'sites', country: null })}
          onCountry={showCountry}
          onPlace={openPlace}
          onClose={close}
        />
      )}
    </section>
  )
}
