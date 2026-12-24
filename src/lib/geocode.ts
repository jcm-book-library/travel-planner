// One look-up per dropped pin, never while typing (Nominatim usage policy).
// Data © OpenStreetMap contributors; the pin picker shows the credit.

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

/** The nearest town's name. Null when the look-up fails: the pin still works without it. */
export async function reverseLookup(lat: number, lng: number): Promise<PlaceName | null> {
  const params = new URLSearchParams({
    format: 'jsonv2',
    lat: lat.toFixed(4),
    lon: lng.toFixed(4),
    zoom: '10', // city level
    'accept-language': 'en',
  })
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), 5000)
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, { signal: stop.signal })
    if (!r.ok) return null
    return readReply(await r.json())
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
