import type { RoughDate } from '../../lib/dates'
import type { LogPlace, Point, Trip, Visit } from '../globe/types'

const yearOf = (d: RoughDate) => (d.visited_on ? Number(d.visited_on.slice(0, 4)) : null)
const ROUGH = ['year', 'about']

/** When a visit was: its own date, or its trip's when it has none or the trip knows better. */
export function whenOf(visit: Visit, trip: Trip | undefined): RoughDate {
  const own = { visited_on: visit.visited_on, date_kind: visit.date_kind }
  if (!trip?.visited_on || !trip.date_kind) return own
  const better = ROUGH.includes(own.date_kind ?? '') && !ROUGH.includes(trip.date_kind) && yearOf(own) === yearOf(trip)
  if (own.visited_on && !better) return own
  // The day a trip started isn't the day I was at each stop.
  return trip.date_kind === 'day'
    ? { visited_on: `${trip.visited_on.slice(0, 7)}-01`, date_kind: 'month' }
    : { visited_on: trip.visited_on, date_kind: trip.date_kind }
}

/** Who was on a visit: its own people, or the trip's when it doesn't say. */
export const peopleOf = (visit: Visit, trip: Trip | undefined): Pick<Visit, 'people' | 'others'> =>
  visit.people === null && visit.others === null && trip ? trip : visit

/** A trip's visits, in the order I went. */
export const stopsOf = (visits: Visit[], tripId: string): Visit[] =>
  visits.filter((v) => v.trip_id === tripId).sort((a, b) => (a.trip_sort ?? 0) - (b.trip_sort ?? 0) || a.id.localeCompare(b.id))

/** How many times I've been: two stops at one place on the same trip are one time. */
export const timesBeen = (visits: Visit[]): number => new Set(visits.map((v) => v.trip_id ?? v.id)).size

/** One stop while a trip is being put together. */
export interface Stop {
  /** The visit it is, or will become. */
  id: string
  place: LogPlace
  /** Already saved on this trip. */
  saved: boolean
}

/** How far apart two dates are in years, or null when they can't be the same visit. */
export function gap(visit: Visit, date: RoughDate): number | null {
  const [a, b] = [yearOf(visit), yearOf(date)]
  if (a === null || b === null) return null
  if (![visit, date].some((d) => ROUGH.includes(d.date_kind!))) {
    // Both know the month: a trip can run on for a while after it starts.
    const months = (a - b) * 12 + Number(visit.visited_on!.slice(5, 7)) - Number(date.visited_on!.slice(5, 7))
    return months >= 0 && months <= 2 ? months / 12 : null
  }
  const years = Math.abs(a - b)
  if (visit.date_kind === 'about' || date.date_kind === 'about') return years <= 2 ? years : null
  return years ? null : 0
}

/**
 * The visit each stop will be. A new stop takes over a visit already written down for that place
 * and time, so making a trip doesn't count it twice.
 */
export function matchStops(stops: Stop[], visits: Visit[], date: RoughDate): { stop: Stop; visit: Visit | null }[] {
  const used = new Set(stops.map((s) => s.id))
  return stops.map((stop) => {
    if (stop.saved) return { stop, visit: visits.find((v) => v.id === stop.id) ?? null }
    const best = visits
      .filter((v) => v.place_id === stop.place.id && !v.trip_id && !used.has(v.id))
      .flatMap((visit) => {
        const away = gap(visit, date)
        return away === null ? [] : [{ visit, away }]
      })
      .sort((a, b) => a.away - b.away)[0]
    if (best) used.add(best.visit.id)
    return { stop, visit: best?.visit ?? null }
  })
}

/** Takes visits off a trip, as the database does: one with nothing of its own goes with it. */
export function releaseStops(visits: Visit[], tripId: string, keep: ReadonlySet<string> = new Set()): Visit[] {
  return visits.flatMap((v) => {
    if (v.trip_id !== tripId || keep.has(v.id)) return [v]
    const bare = !v.visited_on && v.people === null && v.others === null && v.note === null
    return bare ? [] : [{ ...v, trip_id: null, trip_sort: null }]
  })
}

/** Trips under the heading they belong to, the latest first and the ones without a date last. */
export function tripsByYear(trips: Trip[]): { heading: string; trips: Trip[] }[] {
  const out: { heading: string; trips: Trip[] }[] = []
  const sorted = [...trips].sort((a, b) => (b.visited_on ?? '').localeCompare(a.visited_on ?? '') || a.name.localeCompare(b.name))
  for (const t of sorted) {
    const heading = !t.visited_on ? 'No date' : t.date_kind === 'about' ? `About ${yearOf(t)}` : String(yearOf(t))
    const group = out.find((g) => g.heading === heading)
    if (group) group.trips.push(t)
    else out.push({ heading, trips: [t] })
  }
  return out
}

/** A line on the map with the places it joins. */
export interface Route {
  id: string
  name: string
  points: Point[]
}

export function routeOf(trip: Trip, visits: Visit[], places: LogPlace[]): Route {
  const byId = new Map(places.map((p) => [p.id, p]))
  const points = stopsOf(visits, trip.id).flatMap((v) => {
    const p = byId.get(v.place_id)
    return p && p.lat !== null && p.lng !== null ? [{ lat: p.lat, lng: p.lng }] : []
  })
  return { id: trip.id, name: trip.name, points }
}

const RAD = Math.PI / 180

/** The shortest way round the world between two points, with enough points along it to curve. */
function arc(a: Point, b: Point): [number, number][] {
  const xyz = ({ lat, lng }: Point) => [Math.cos(lat * RAD) * Math.cos(lng * RAD), Math.cos(lat * RAD) * Math.sin(lng * RAD), Math.sin(lat * RAD)]
  const [p, q] = [xyz(a), xyz(b)]
  const angle = Math.acos(Math.min(1, Math.max(-1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])))
  const steps = Math.max(1, Math.ceil(angle / RAD / 2))
  // Opposite sides of the world have no one shortest way; a plain line will do.
  if (angle < 1e-6 || Math.PI - angle < 1e-3) return [[a.lng, a.lat], [b.lng, b.lat]]
  return Array.from({ length: steps + 1 }, (_, i): [number, number] => {
    if (i === 0) return [a.lng, a.lat]
    if (i === steps) return [b.lng, b.lat]
    const [s, t] = [Math.sin((1 - i / steps) * angle) / Math.sin(angle), Math.sin((i / steps) * angle) / Math.sin(angle)]
    const [x, y, z] = [0, 1, 2].map((k) => s * p[k] + t * q[k])
    return [Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD]
  })
}

/** The route as lines, cut where it crosses the edge of the map at 180 degrees. */
export function routeLines(points: Point[]): [number, number][][] {
  const lines: [number, number][][] = []
  let line: [number, number][] = []
  const add = (at: [number, number]) => {
    const last = line[line.length - 1]
    if (last && Math.abs(at[0] - last[0]) > 180) {
      const side = last[0] > 0 ? 180 : -180
      const next = at[0] + 2 * side
      const share = next === last[0] ? 0 : (side - last[0]) / (next - last[0])
      const lat = last[1] + (at[1] - last[1]) * share
      line.push([side, lat])
      lines.push(line)
      line = [[-side, lat]]
    }
    line.push(at)
  }
  points.forEach((p, i) => {
    if (i) arc(points[i - 1], p).slice(1).forEach(add)
    else add([p.lng, p.lat])
  })
  if (line.length > 1) lines.push(line)
  return lines
}

/** The box around some longitudes and latitudes, going the short way when they sit either side of 180 degrees. */
export function boxAround(at: [number, number][]): [number, number, number, number] {
  const lngs = [...new Set(at.map((p) => p[0]))].sort((a, b) => a - b)
  const lats = at.map((p) => p[1])
  let [west, widest] = [lngs[0], lngs[0] + 360 - lngs[lngs.length - 1]]
  for (let i = 1; i < lngs.length; i++) {
    if (lngs[i] - lngs[i - 1] > widest) [west, widest] = [lngs[i], lngs[i] - lngs[i - 1]]
  }
  return [west, Math.min(...lats), west + 360 - widest, Math.max(...lats)]
}
