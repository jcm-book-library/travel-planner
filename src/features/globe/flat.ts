import type { Position } from 'geojson'
import type { World } from './world'

// The flat map is Equal Earth (Savric, Patterson and Jenny, 2018), which keeps countries their true size.
// The map library only draws Mercator, so points are moved first to where Mercator will put them
// in the Equal Earth place. Satellite pictures can't be moved like that, so this is plain look only.
const [A1, A2, A3, A4] = [1.340264, -0.081106, 0.000893, 0.003796]
const M = Math.sqrt(3) / 2
const RAD = Math.PI / 180

const height = (t: number) => t * (A1 + A2 * t ** 2 + t ** 6 * (A3 + A4 * t ** 2))
const slope = (t: number) => A1 + 3 * A2 * t ** 2 + t ** 6 * (7 * A3 + 9 * A4 * t ** 2)
const EDGE = Math.PI / (M * A1) // x at 180 degrees on the equator

export function toFlat(lng: number, lat: number): [number, number] {
  const t = Math.asin(M * Math.sin(lat * RAD))
  const x = (lng * RAD * Math.cos(t)) / (M * slope(t))
  const y = (height(t) * Math.PI) / EDGE
  return [(x / EDGE) * 180, (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / RAD]
}

/** Back to real longitude and latitude. Null when it's off the edge of the world. */
export function fromFlat(lng: number, lat: number): [number, number] | null {
  const y = (Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) * EDGE) / Math.PI
  let t = y
  for (let i = 0; i < 12; i++) t -= (height(t) - y) / slope(t)
  const s = Math.sin(t) / M
  const back = ((lng / 180) * EDGE * M * slope(t)) / Math.cos(t) / RAD
  if (!(Math.abs(s) <= 1) || !(Math.abs(back) <= 180)) return null
  return [back, Math.asin(s) / RAD]
}

// Long straight edges curve on this map, so they get points along the way.
function ringToFlat(ring: Position[]): Position[] {
  const out: Position[] = []
  ring.forEach(([lng, lat], i) => {
    if (i) {
      const [pLng, pLat] = ring[i - 1]
      const steps = Math.ceil(Math.max(Math.abs(lng - pLng), Math.abs(lat - pLat)) / 2)
      for (let k = 1; k < steps; k++) out.push(toFlat(pLng + ((lng - pLng) * k) / steps, pLat + ((lat - pLat) * k) / steps))
    }
    out.push(toFlat(lng, lat))
  })
  return out
}

const EDGE_RING = [[-180, -90], [-180, 90], [180, 90], [180, -90], [-180, -90]]

/** The same world, ready for the flat map, with the sea as a shape of its own. */
export function flatWorld(world: World) {
  return {
    shapes: {
      ...world.shapes,
      features: world.shapes.features.map((f) => ({
        ...f,
        geometry:
          f.geometry.type === 'Polygon'
            ? { type: 'Polygon' as const, coordinates: f.geometry.coordinates.map(ringToFlat) }
            : { type: 'MultiPolygon' as const, coordinates: f.geometry.coordinates.map((p) => p.map(ringToFlat)) },
      })),
    },
    labels: {
      ...world.labels,
      features: world.labels.features.map((f) => ({
        ...f,
        geometry: { type: 'Point' as const, coordinates: toFlat(f.geometry.coordinates[0], f.geometry.coordinates[1]) },
      })),
    },
    sea: { type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [ringToFlat(EDGE_RING)] } },
  }
}
