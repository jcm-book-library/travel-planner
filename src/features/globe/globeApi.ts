import { supabase } from '../../lib/supabase'
import type { DateKind } from '../../lib/dates'
import type { BeenCountry, CountryItem, LogPlace, Mark, Site, Trip, Visit } from './types'

function client() {
  if (!supabase) throw new Error('Not connected to the database yet.')
  return supabase
}

export interface GlobeRows {
  items: CountryItem[]
  marks: Mark[]
  places: LogPlace[]
  been: BeenCountry[]
  /** Null until P005_visits.sql has been run in full. */
  visits: Visit[] | null
  /** Null until P006_trips.sql has been run in full. */
  trips: Trip[] | null
}

// RLS limits marks, places and the view to my own rows.
export async function loadGlobe(): Promise<GlobeRows> {
  const db = client()
  const [items, marks, places, been, visits, trips] = await Promise.all([
    db.from('list_items').select('id, item_key, extra').eq('list_id', 'countries').is('deleted_at', null),
    db.from('marks').select('*').is('deleted_at', null),
    db
      .from('log_places')
      .select('*') // naming times_about would fail before P005 has been run
      .is('deleted_at', null)
      .order('name'),
    db.from('my_countries').select('country_code, years'),
    loadVisits(),
    loadTrips(),
  ])
  const error = items.error ?? marks.error ?? places.error ?? been.error
  if (error) throw error
  return {
    items: items.data as CountryItem[],
    marks: marks.data as Mark[],
    places: (places.data as LogPlace[]).map(({ id, name, kind, country_code, lat, lng, years, note, times_about }) => ({
      id, name, kind, country_code, lat, lng, years, note, times_about: times_about ?? null,
    })),
    been: been.data as BeenCountry[],
    visits,
    trips: visits && trips,
  }
}

// The database hands over at most 1,000 rows at a time, and the list is longer than that.
const PAGE = 1000

/** The whole UNESCO list. Empty until its seed file (S003) has been run. */
export async function loadSites(): Promise<Site[]> {
  const all: Site[] = []
  for (;;) {
    const { data, error } = await client()
      .from('list_items')
      .select('id, item_key, name, lat, lng, extra')
      .eq('list_id', 'unesco')
      .is('deleted_at', null)
      .order('sort')
      .order('id')
      .range(all.length, all.length + PAGE - 1)
    if (error) throw error
    all.push(...(data as Site[]))
    if (data.length < PAGE) return all
  }
}

// What the database says when a table isn't there, or hasn't been opened to the app. P005 and P006 fix both.
const NO_TABLE = ['42P01', 'PGRST205', '42501']

async function loadVisits(): Promise<Visit[] | null> {
  const all: Visit[] = []
  for (;;) {
    const { data, error } = await client()
      .from('log_visits')
      .select('*') // naming trip_id would fail before P006 has been run
      .is('deleted_at', null)
      .order('id')
      .range(all.length, all.length + PAGE - 1)
    if (error && NO_TABLE.includes(error.code)) return null
    if (error) throw error
    all.push(
      ...(data as Visit[]).map(({ id, place_id, visited_on, date_kind, people, others, note, trip_id, trip_sort }) => ({
        id, place_id, visited_on, date_kind, people, others, note, trip_id: trip_id ?? null, trip_sort: trip_sort ?? null,
      })),
    )
    if (data.length < PAGE) return all
  }
}

type Details = Pick<Trip, 'purpose' | 'people' | 'others'> & { trip_id: string; date_kind: DateKind | null }

// `trips` is shared with the Companion; what only the Planner knows about a trip is in `trip_details`.
async function loadTrips(): Promise<Trip[] | null> {
  const [trips, details] = await Promise.all([
    client().from('trips').select('id, name, start_date').eq('status', 'archived').is('deleted_at', null),
    client().from('trip_details').select('trip_id, date_kind, purpose, people, others').is('deleted_at', null),
  ])
  if (details.error && NO_TABLE.includes(details.error.code)) return null
  const error = trips.error ?? details.error
  if (error) throw error
  const byTrip = new Map((details.data as Details[]).map((d) => [d.trip_id, d]))
  return (trips.data as { id: string; name: string; start_date: string | null }[]).map(({ id, name, start_date }) => {
    const d = byTrip.get(id)
    return {
      id,
      name,
      visited_on: start_date,
      date_kind: start_date ? (d?.date_kind ?? 'day') : null, // the Companion's trips have exact dates
      purpose: d?.purpose ?? null,
      people: d?.people ?? null,
      others: d?.others ?? null,
    }
  })
}

/** Saves a trip and its stops, all or nothing. */
export async function saveTripRows(t: Trip, stops: { id: string; place_id: string }[]): Promise<void> {
  const { error } = await client().rpc('save_trip', {
    p_id: t.id, p_name: t.name, p_start: t.visited_on, p_kind: t.date_kind, p_purpose: t.purpose, p_people: t.people, p_others: t.others, p_stops: stops,
  })
  if (error) throw error
}

export async function deleteTripRows(id: string): Promise<void> {
  const { error } = await client().rpc('delete_trip', { p_id: id })
  if (error) throw error
}

type Table = 'marks' | 'log_places' | 'log_visits'

export async function insertRow(table: Table, rows: Mark | Partial<LogPlace> | Partial<Visit>[]): Promise<void> {
  // An upsert, so trying again after half a save doesn't trip over the half that worked.
  const { error } = await client().from(table).upsert(rows as never)
  if (error) throw error
}

// .single() makes an update that matched nothing an error instead of a silent miss.
export async function updateRow(table: Table, id: string, patch: Partial<Mark> | Partial<LogPlace> | Partial<Visit>): Promise<void> {
  const { error } = await client().from(table).update(patch as object as Record<string, unknown>).eq('id', id).select('id').single()
  if (error) throw error
}

export async function softDelete(table: Table, id: string): Promise<void> {
  const { error } = await client().from(table).update({ deleted_at: new Date().toISOString() }).eq('id', id)
  if (error) throw error
}
