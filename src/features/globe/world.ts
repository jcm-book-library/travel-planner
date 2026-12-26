import type { Feature, FeatureCollection, MultiPolygon, Point as GeoPoint, Polygon, Position } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { countryName } from '../../lib/countries'
import worldUrl from './world.topo.json?url'

interface Props {
  code: string
  continent: string
  lng: number
  lat: number
}
type Shape = Feature<Polygon | MultiPolygon, Props>

export interface World {
  shapes: FeatureCollection<Polygon | MultiPolygon, Props>
  labels: FeatureCollection<GeoPoint, { code: string; name: string; tiny: boolean }>
}

/** Where to look, and how many degrees across the thing is. */
export interface View {
  lng: number
  lat: number
  span: number
  /** Its width and height in the same degrees, when they're worth fitting separately. */
  size?: [number, number]
  /** West, south, east, north. */
  bounds?: [number, number, number, number]
}

export const CONTINENTS: Record<string, View> = {
  Africa: { lng: 18, lat: 3, span: 78 },
  Asia: { lng: 90, lat: 32, span: 88 },
  Europe: { lng: 14, lat: 53, span: 40 },
  'North America': { lng: -96, lat: 42, span: 82 },
  'South America': { lng: -61, lat: -20, span: 72 },
  Oceania: { lng: 148, lat: -24, span: 66 },
  Antarctica: { lng: 0, lat: -84, span: 90 },
}

// Too small for the source shapes (it collapses to nothing), so a rough outline drawn by hand.
const VATICAN: Position[] = [
  [12.4458, 41.90202],
  [12.44763, 41.90316],
  [12.44892, 41.90489],
  [12.45057, 41.90635],
  [12.45302, 41.90663],
  [12.45534, 41.9074],
  [12.45571, 41.90626],
  [12.45767, 41.90571],
  [12.45767, 41.9033],
  [12.4584, 41.90225],
  [12.4576, 41.90134],
  [12.4562, 41.90161],
  [12.45461, 41.90125],
  [12.45442, 41.9002],
  [12.44812, 41.90088],
  [12.4458, 41.90202],
]

let loading: Promise<World> | null = null

export function loadWorld(): Promise<World> {
  loading ??= fetch(worldUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`World shapes: ${r.status}`)
      return r.json()
    })
    .then(buildWorld)
    .catch((e) => {
      loading = null // so the next try fetches again
      throw e
    })
  return loading
}

export function buildWorld(topo: Topology): World {
  const fc = feature(topo, topo.objects.countries as GeometryCollection<Omit<Props, 'code'>>)
  const features = fc.features
    .filter((f) => f.geometry)
    .map((f) => ({ ...f, properties: { ...f.properties, code: String(f.id ?? '') } }) as Shape)
    .map((f): Shape => (f.id === 'VA' ? { ...f, geometry: { type: 'Polygon', coordinates: [VATICAN] } } : f))
    // Last, so it's drawn on top of Italy, which has no hole for it.
    .sort((a, b) => Number(a.id === 'VA') - Number(b.id === 'VA'))
  return {
    shapes: { type: 'FeatureCollection', features },
    labels: {
      type: 'FeatureCollection',
      features: features
        .filter((f) => f.properties.code)
        .map((f) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [f.properties.lng, f.properties.lat] },
          properties: { code: f.properties.code, name: countryName(f.properties.code), tiny: viewOf(f).span < 1.5 },
        })),
    },
  }
}

const polygons = (f: Shape): Position[][][] =>
  f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates

// Frames the biggest piece, so France isn't framed with its far-off islands.
function viewOf(f: Shape): View {
  let best = { size: -1, lng: 0, lat: 0, span: 0, box: [0, 0] as [number, number], bounds: [0, 0, 0, 0] as [number, number, number, number] }
  for (const [ring] of polygons(f)) {
    const xs = ring.map((p) => p[0])
    const ys = ring.map((p) => p[1])
    const [w, e, s, n] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const lat = (s + n) / 2
    const width = (e - w) * Math.cos((lat * Math.PI) / 180)
    const size = width * (n - s)
    if (size > best.size) best = { size, lng: (w + e) / 2, lat, span: Math.max(width, n - s), box: [width, n - s], bounds: [w, s, e, n] }
  }
  return { lng: best.lng, lat: best.lat, span: best.span, size: best.box, bounds: best.bounds }
}

export function countryView(world: World, code: string): View | null {
  const wanted = code === 'GB' ? 'GB-ENG' : code // the UK is drawn as its four countries
  const f = world.shapes.features.find((x) => x.properties.code === wanted)
  return f ? viewOf(f) : null
}

function inRing(ring: Position[], x: number, y: number): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** The country at a point, or null at sea. */
export function countryAt(world: World, lng: number, lat: number): string | null {
  const x = ((((lng + 180) % 360) + 360) % 360) - 180
  // What's drawn on top is what gets tapped.
  for (const f of [...world.shapes.features].reverse()) {
    if (!f.properties.code) continue
    // Even-odd over all rings, so enclaves (Lesotho, San Marino) are holes.
    if (polygons(f).some((rings) => rings.filter((r) => inRing(r, x, lat)).length % 2 === 1)) return f.properties.code
  }
  return null
}
