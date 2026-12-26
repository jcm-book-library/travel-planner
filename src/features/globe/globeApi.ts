import { supabase } from '../../lib/supabase'
import type { BeenCountry, CountryItem, LogPlace, Mark, Site } from './types'

function client() {
  if (!supabase) throw new Error('Not connected to the database yet.')
  return supabase
}

export interface GlobeRows {
  items: CountryItem[]
  marks: Mark[]
  places: LogPlace[]
  been: BeenCountry[]
}

// RLS limits marks, places and the view to my own rows.
export async function loadGlobe(): Promise<GlobeRows> {
  const db = client()
  const [items, marks, places, been] = await Promise.all([
    db.from('list_items').select('id, item_key, extra').eq('list_id', 'countries').is('deleted_at', null),
    db.from('marks').select('*').is('deleted_at', null),
    db
      .from('log_places')
      .select('id, name, kind, country_code, lat, lng, years, note')
      .is('deleted_at', null)
      .order('name'),
    db.from('my_countries').select('country_code, years'),
  ])
  const error = items.error ?? marks.error ?? places.error ?? been.error
  if (error) throw error
  return {
    items: items.data as CountryItem[],
    marks: marks.data as Mark[],
    places: places.data as LogPlace[],
    been: been.data as BeenCountry[],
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

type Table = 'marks' | 'log_places'

export async function insertRow(table: Table, row: Mark | LogPlace): Promise<void> {
  const { error } = await client().from(table).insert(row as object as Record<string, unknown>)
  if (error) throw error
}

// .single() makes an update that matched nothing an error instead of a silent miss.
export async function updateRow(table: Table, id: string, patch: Partial<Mark> | Partial<LogPlace>): Promise<void> {
  const { error } = await client().from(table).update(patch as object as Record<string, unknown>).eq('id', id).select('id').single()
  if (error) throw error
}

export async function softDelete(table: Table, id: string): Promise<void> {
  const { error } = await client().from(table).update({ deleted_at: new Date().toISOString() }).eq('id', id)
  if (error) throw error
}
