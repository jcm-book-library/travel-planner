// One look-up per dropped pin or tap on Search, never while typing (Nominatim usage policy).
// Data © OpenStreetMap contributors; the screens that use it show the credit.

export interface PlaceName {
  label: string
  country_code: string | null
}

interface Reply {
  name?: string
  address?: Record<string, string>
}

const NAME_KEYS = ['city', 'town', 'village', 'hamlet', 'municipality', 'suburb', 'island', 'county', 'state', 'region']

export function readReply(data: Reply): PlaceName {
  const a = data.address ?? {}
  const key = NAME_KEYS.find((k) => a[k])
  const code = a.country_code?.toUpperCase()
  return {
    label: (key && a[key]) || data.name || '',
    country_code: code && /^[A-Z]{2}$/.test(code) ? code : null,
  }
}

async function ask<T>(path: string, params: Record<string, string>): Promise<T | null> {
  const query = new URLSearchParams({ format: 'jsonv2', 'accept-language': 'en', ...params })
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), 5000)
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/${path}?${query}`, { signal: stop.signal })
    return r.ok ? ((await r.json()) as T) : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** The nearest town's name. Null when the look-up fails: the pin still works without it. */
export async function reverseLookup(lat: number, lng: number): Promise<PlaceName | null> {
  // zoom 10 is city level
  const data = await ask<Reply>('reverse', { lat: lat.toFixed(4), lon: lng.toFixed(4), zoom: '10' })
  return data && readReply(data)
}

export interface Hit {
  name: string
  country_code: string | null
  region: string
  lat: number
  lng: number
  /** OpenStreetMap's word for it: 'village', 'stadium', 'museum'... */
  type: string
}

interface SearchReply extends Reply {
  lat: string
  lon: string
  type?: string
  addresstype?: string
}

export function readHits(data: SearchReply[]): Hit[] {
  return data
    .filter((d) => d.name)
    .map((d) => ({
      name: d.name!,
      country_code: readReply(d).country_code,
      region: d.address?.state ?? d.address?.county ?? '',
      lat: Number(Number(d.lat).toFixed(5)),
      lng: Number(Number(d.lon).toFixed(5)),
      type: ['city', 'town', 'village', 'hamlet'].includes(d.addresstype ?? '') ? d.addresstype! : (d.type ?? ''),
    }))
}

/** Search the whole map for a name. Null when the service can't be reached. */
export async function searchEverywhere(text: string, country: string | null): Promise<Hit[] | null> {
  const data = await ask<SearchReply[]>('search', {
    q: text,
    limit: '8',
    addressdetails: '1',
    ...(country ? { countrycodes: country.toLowerCase() } : {}),
  })
  return data && readHits(data)
}
