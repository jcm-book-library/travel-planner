import { supabase } from '../../lib/supabase'
import type { BeenCountry, CountryItem, LogPlace, Mark, Site, Visit } from './types'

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
}

// RLS limits marks, places and the view to my own rows.
export async function loadGlobe(): Promise<GlobeRows> {
  const db = client()
  const [items, marks, places, been, visits] = await Promise.all([
    db.from('list_items').select('id, item_key, extra').eq('list_id', 'countries').is('deleted_at', null),
    db.from('marks').select('*').is('deleted_at', null),
    db
      .from('log_places')
      .select('*') // naming times_about would fail before P005 has been run
      .is('deleted_at', null)
      .order('name'),
    db.from('my_countries').select('country_code, years'),
    loadVisits(),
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

// What the database says when a table isn't there, or hasn't been opened to the app. P005 fixes both.
const NO_TABLE = ['42P01', 'PGRST205', '42501']

async function loadVisits(): Promise<Visit[] | null> {
  const all: Visit[] = []
  for (;;) {
    const { data, error } = await client()
      .from('log_visits')
      .select('id, place_id, visited_on, date_kind, people, others, note')
      .is('deleted_at', null)
      .order('id')
      .range(all.length, all.length + PAGE - 1)
    if (error && NO_TABLE.includes(error.code)) return null
    if (error) throw error
    all.push(...(data as Visit[]))
    if (data.length < PAGE) return all
  }
}

type Table = 'marks' | 'log_places' | 'log_visits'

export async function insertRow(table: Table, rows: Mark | Partial<LogPlace> | Visit[]): Promise<void> {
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
