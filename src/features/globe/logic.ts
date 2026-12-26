import { UK_NATIONS } from '../../lib/countries'
import type { Note } from '../notes/types'
import { whenOf } from '../trips/logic'
import type { BeenCountry, CountryItem, LogPlace, Mark, MarkChange, Site, Trip, Visit } from './types'

export const UN_MEMBERS = 193
const FIRST_YEAR = 1900

/** '2014, 2027 2014' -> [2014, 2027]. Null when something in it isn't a year I could have been there. */
export function parseYears(text: string, thisYear = new Date().getFullYear()): number[] | null {
  const parts = text.split(/[\s,;]+/).filter(Boolean)
  const years = parts.map((p) => (/^\d{4}$/.test(p) ? Number(p) : NaN))
  if (years.some((y) => !(y >= FIRST_YEAR && y <= thisYear))) return null
  return [...new Set(years)].sort((a, b) => a - b)
}

/** The `my_countries` view without a database: from ticks and places (no trips). */
export function countriesFrom(items: CountryItem[], marks: Mark[], places: LogPlace[]): BeenCountry[] {
  const code = new Map(items.map((i) => [i.id, i.item_key]))
  const years = new Map<string, Set<number>>()
  const add = (c: string | null | undefined, ys: number[]) => {
    if (!c) return
    const set = years.get(c) ?? new Set<number>()
    ys.forEach((y) => set.add(y))
    years.set(c, set)
  }
  for (const m of marks) if (m.state === 'been') add(code.get(m.list_item_id), m.years)
  for (const p of places) add(p.country_code, p.years)
  return [...years].map(([country_code, ys]) => ({ country_code, years: [...ys].sort((a, b) => a - b) }))
}

/** Countries I want to see and haven't been to. */
export function wantedCodes(items: CountryItem[], marks: Mark[], been: BeenCountry[]): string[] {
  const code = new Map(items.map((i) => [i.id, i.item_key]))
  const done = new Set(been.map((b) => b.country_code))
  return marks
    .filter((m) => m.state === 'want')
    .map((m) => code.get(m.list_item_id))
    .filter((c): c is string => Boolean(c) && !done.has(c!))
}

const isNation = (code: string) => UK_NATIONS.some(([c]) => c === code)

// Not UN members, but they count as countries in my number. Other extras are territories.
const ALSO_COUNTRIES = new Set(['VA', 'PS', 'XK', 'TW'])

/**
 * Splits the UK using pins: a place pinned in Edinburgh counts for Scotland.
 * 'GB' itself stays only when ticked, or when nothing says which part it was.
 */
export function splitUk(been: BeenCountry[], pinned: BeenCountry[], ukTicked: boolean): BeenCountry[] {
  const years = new Map(been.map((b) => [b.country_code, new Set(b.years)]))
  for (const p of pinned) {
    if (!isNation(p.country_code)) continue
    const set = years.get(p.country_code) ?? new Set<number>()
    p.years.forEach((y) => set.add(y))
    years.set(p.country_code, set)
  }
  if (!ukTicked && [...years.keys()].some(isNation)) years.delete('GB')
  return [...years].map(([country_code, ys]) => ({ country_code, years: [...ys].sort((a, b) => a - b) }))
}

/** My number, territories, and UN members. The UK's four each count as a country, but once for the UN. */
export function countBeen(been: BeenCountry[], unCodes: ReadonlySet<string>) {
  const codes = been.map((b) => b.country_code)
  const split = codes.some(isNation)
  const shown = codes.filter((c) => c !== 'GB' || !split)
  const countries = shown.filter((c) => c === 'GB' || unCodes.has(c) || isNation(c) || ALSO_COUNTRIES.has(c)).length
  const un = new Set(codes.map((c) => (isNation(c) ? 'GB' : c)).filter((c) => unCodes.has(c))).size
  return { countries, territories: shown.length - countries, un }
}

/** Countries with a flag that sits beside been/want: on the next trip, or off limits. */
export function flaggedCodes(items: CountryItem[], marks: Mark[], flag: 'next_trip' | 'unable'): string[] {
  const code = new Map(items.map((i) => [i.id, i.item_key]))
  return marks.filter((m) => m[flag]).flatMap((m) => code.get(m.list_item_id) ?? [])
}

/** A place's visits, the latest first. The ones without a date go last. */
export function visitsTo(visits: Visit[], placeId: string, trips: Trip[] = []): Visit[] {
  const at = (v: Visit) => whenOf(v, trips.find((t) => t.id === v.trip_id)).visited_on ?? ''
  return visits
    .filter((v) => v.place_id === placeId)
    .sort((a, b) => at(b).localeCompare(at(a)) || a.id.localeCompare(b.id))
}

/** The years of some visits, as the database works them out for the place. */
export function yearsOf(visits: Visit[], trips: Trip[] = []): number[] {
  const dates = visits.map((v) => v.visited_on ?? trips.find((t) => t.id === v.trip_id)?.visited_on)
  return [...new Set(dates.flatMap((d) => (d ? [Number(d.slice(0, 4))] : [])))].sort((a, b) => a - b)
}

/** 'Maya, Tom and 11 others'; blank when it wasn't said. */
export function peopleText({ people, others }: Pick<Visit, 'people' | 'others'>): string {
  const names = people ?? []
  const rest = others ? `${others} ${others === 1 ? 'other' : 'others'}` : ''
  if (!names.length && !rest) return people ? 'On my own' : ''
  const all = rest ? [...names, rest] : names
  return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}` : all[0]
}

/** 'maya , Tom' -> ['Maya', 'Tom'], spelt the way each name was before. */
export function parsePeople(text: string, known: string[]): string[] {
  const names = text.split(/,|\band\b/i).map((n) => n.trim().replace(/\s+/g, ' ')).filter(Boolean)
  const spelt = names.map((n) => known.find((k) => k.toLowerCase() === n.toLowerCase()) ?? n)
  return spelt.filter((n, i) => spelt.findIndex((x) => x.toLowerCase() === n.toLowerCase()) === i)
}

/** Names used before, the most common first. */
export function knownPeople(visits: Pick<Visit, 'people'>[]): string[] {
  const seen = new Map<string, number>()
  for (const n of visits.flatMap((v) => v.people ?? [])) seen.set(n, (seen.get(n) ?? 0) + 1)
  return [...seen].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([n]) => n)
}

export interface CountrySites {
  code: string
  seen: number
  sites: Site[]
}

/** The sites under each country. One that crosses a border is under every country it's in. */
export function sitesByCountry(sites: Site[], seen: ReadonlySet<string>): Map<string, CountrySites> {
  const out = new Map<string, CountrySites>()
  for (const s of sites) {
    for (const code of s.extra.countries) {
      const c = out.get(code) ?? { code, seen: 0, sites: [] }
      c.sites.push(s)
      if (seen.has(s.id)) c.seen++
      out.set(code, c)
    }
  }
  return out
}

/** What the mark becomes after a change, or null when nothing is left to keep. */
export function changeMark(mark: Mark | undefined, patch: Partial<MarkChange>): MarkChange | null {
  const { state = 'none', years = [], next_trip, unable } = mark ?? {}
  const next: MarkChange = { state, years, ...(next_trip && { next_trip }), ...(unable && { unable }), ...patch }
  if (next.state !== 'been') next.years = []
  return next.state === 'none' && !next.next_trip && !next.unable ? null : next
}

/** Notes worth a pin: they have a point and are still open. */
export function pinnedNotes(notes: Note[]): Note[] {
  return notes.filter((n) => n.lat !== null && n.lng !== null && n.status !== 'done' && n.status !== 'dropped')
}
