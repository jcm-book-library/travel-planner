import { useCallback, useEffect, useMemo, useState } from 'react'
import { isConfigured } from '../../lib/supabase'
import { useSession } from '../auth/useSession'
import { loadSites } from './globeApi'
import { sitesByCountry } from './logic'
import type { Mark, Site } from './types'

const local = (key: string, name: string, lng: number, lat: number, inscribed: number, category: Site['extra']['category'], ...countries: string[]): Site => ({
  id: `unesco-${key}`,
  item_key: key,
  name,
  lat,
  lng,
  extra: { countries, inscribed, category },
})
// A handful of real ones, for trying things out without a database.
const LOCAL: Site[] = [
  local('772', 'Fertö / Neusiedlersee Cultural Landscape', 16.72, 47.72, 2001, 'cultural', 'AT', 'HU'),
  local('806', 'Hallstatt-Dachstein / Salzkammergut Cultural Landscape', 13.65, 47.56, 1997, 'cultural', 'AT'),
  local('1033', 'Historic Centre of Vienna', 16.38, 48.22, 2001, 'cultural', 'AT'),
  local('786', 'Palace and Gardens of Schönbrunn', 16.31, 48.19, 1996, 'cultural', 'AT'),
  local('166', 'Sydney Opera House', 151.215, -33.857, 2007, 'cultural', 'AU'),
  local('447', 'Uluṟu-Kata Tjuṯa National Park', 131, -25.33, 1987, 'mixed', 'AU'),
]

// The list hardly ever changes, so it's fetched once while the app is open.
let loading: Promise<Site[]> | null = null

/** The UNESCO list with my ticks. Empty until it has loaded, or if it isn't in the database yet. */
export function useSites(marks: Mark[]) {
  const { session } = useSession()
  const signedIn = Boolean(session)
  const [sites, setSites] = useState<Site[]>(isConfigured ? [] : LOCAL)

  useEffect(() => {
    if (!isConfigured || !signedIn) return
    let active = true
    const load = () => {
      loading ??= loadSites().then(
        (rows) => {
          if (!rows.length) loading = null
          return rows
        },
        (e) => {
          loading = null // so the next try fetches again
          throw e
        },
      )
      loading.then(
        (rows) => active && setSites(rows),
        () => {}, // the rest of the page works without it
      )
    }
    load()
    window.addEventListener('online', load)
    return () => {
      active = false
      window.removeEventListener('online', load)
    }
  }, [signedIn])

  const byItem = useMemo(() => new Map(marks.map((m) => [m.list_item_id, m])), [marks])
  const { seen, wanted } = useMemo(() => {
    const ids = (state: Mark['state']) => new Set(sites.filter((s) => byItem.get(s.id)?.state === state).map((s) => s.id))
    return { seen: ids('been'), wanted: ids('want') }
  }, [sites, byItem])
  const byCountry = useMemo(() => sitesByCountry(sites, seen), [sites, seen])
  const markOf = useCallback((id: string) => byItem.get(id), [byItem])
  return { sites, seen, wanted, byCountry, markOf }
}
