import { UK_NATIONS } from '../../lib/countries'
import type { Note } from '../notes/types'
import type { BeenCountry, CountryItem, LogPlace, Mark, MarkChange, Site } from './types'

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
