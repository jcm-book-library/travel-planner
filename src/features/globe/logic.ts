import type { Note } from '../notes/types'
import type { BeenCountry, CountryItem, LogPlace, Mark } from './types'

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

/** '3 countries · 2% of the UN 193'. Territories are shown but don't count towards the %. */
export function summary(been: BeenCountry[], unCodes: ReadonlySet<string>): string {
  const un = been.filter((b) => unCodes.has(b.country_code)).length
  const others = been.length - un
  const pct = (un / UN_MEMBERS) * 100
  const shown = pct > 0 && pct < 1 ? '<1' : String(Math.round(pct))
  const text = `${un} ${un === 1 ? 'country' : 'countries'} · ${shown}% of the UN ${UN_MEMBERS}`
  return others ? `${text} · ${others} ${others === 1 ? 'territory' : 'territories'}` : text
}

/** Notes worth a pin: they have a point and are still open. */
export function pinnedNotes(notes: Note[]): Note[] {
  return notes.filter((n) => n.lat !== null && n.lng !== null && n.status !== 'done' && n.status !== 'dropped')
}
