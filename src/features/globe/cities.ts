import type { PlaceKind } from './types'
import citiesUrl from './cities.json?url'

/** Something the search found, ready to become a place. */
export interface Found {
  name: string
  country_code: string | null
  /** Tells two places with the same name apart, e.g. 'VIC'. */
  region: string
  lat: number
  lng: number
  kind: PlaceKind
}

export interface CityList {
  found: Found[] // biggest first
  folded: string[] // the names, ready to compare
}

/** Lower case, no accents, so 'hoi an' finds 'Hội An'. */
export const fold = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').replace(/[øØ]/g, 'o').replace(/[łŁ]/g, 'l').replace(/[’‘']/g, '').toLowerCase()

export function readCities(data: { cities: number; text: string }): CityList {
  const found = data.text.split('\n').map((line, i): Found => {
    const [name, country_code, region, lat, lng] = line.split('|')
    return { name, country_code, region, lat: Number(lat), lng: Number(lng), kind: i < data.cities ? 'city' : 'town' }
  })
  return { found, folded: found.map((f) => fold(f.name)) }
}

let loading: Promise<CityList> | null = null

export function loadCities(): Promise<CityList> {
  loading ??= fetch(citiesUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`Cities: ${r.status}`)
      return r.json()
    })
    .then(readCities)
    .catch((e) => {
      loading = null // so the next try fetches again
      throw e
    })
  return loading
}

/** Names that start with the text first, then ones with a later word that does. Biggest first in each. */
export function searchCities(list: CityList, text: string, country: string | null, max = 12): Found[] {
  const q = fold(text.trim())
  if (q.length < 2) return []
  const starts: Found[] = []
  const later: Found[] = []
  for (let i = 0; i < list.found.length && starts.length < max; i++) {
    const f = list.found[i]
    if (country && f.country_code !== country) continue
    if (list.folded[i].startsWith(q)) starts.push(f)
    else if (later.length < max && (list.folded[i].includes(` ${q}`) || list.folded[i].includes(`-${q}`))) later.push(f)
  }
  return [...starts, ...later].slice(0, max)
}
