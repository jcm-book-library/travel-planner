const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** '19 Oct 26'. A 'yyyy-mm-dd' string is a calendar date: no timezone shift. */
export function formatDate(d: Date | string): string {
  let day: number
  let month: number
  let year: number
  const m = typeof d === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(d) : null
  if (m) {
    year = Number(m[1])
    month = Number(m[2]) - 1
    day = Number(m[3])
  } else {
    const date = typeof d === 'string' ? new Date(d) : d
    year = date.getFullYear()
    month = date.getMonth()
    day = date.getDate()
  }
  return `${day} ${MONTHS[month]} ${String(year % 100).padStart(2, '0')}`
}

/** [2024, 2016, 2024] -> '2016, 2024' */
export function formatYears(years: number[]): string {
  return [...new Set(years)].sort((a, b) => a - b).join(', ')
}

/** How exact a date is. A month is stored as its 1st, a year or "about" a year as 1 Jan. */
export type DateKind = 'day' | 'month' | 'year' | 'about'
export interface RoughDate {
  visited_on: string | null // yyyy-mm-dd
  date_kind: DateKind | null
}

const LONG_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December',
]
const FIRST_YEAR = 1900

/** '14 Mar 17', 'Mar 17', '2017', 'About 1998', or 'No date'. `long` spells it out, so 'Mar 17' can't be read as the 17th. */
export function formatWhen({ visited_on, date_kind }: RoughDate, long = false): string {
  if (!visited_on || !date_kind) return 'No date'
  const [year, month, day] = visited_on.split('-').map(Number)
  if (date_kind === 'year') return String(year)
  if (date_kind === 'about') return `About ${year}`
  const m = (long ? LONG_MONTHS : MONTHS)[month - 1]
  const y = long ? year : String(year % 100).padStart(2, '0')
  return date_kind === 'month' ? `${m} ${y}` : `${day} ${m} ${y}`
}

/**
 * Reads '14 Mar 2017', '14/3/17', 'Mar 2017', '3/2017', '2017' or 'about 1998'. Blank is no date.
 * Null when it can't be read, isn't a real day, or hasn't happened yet.
 */
export function parseWhen(text: string, today = new Date()): RoughDate | null {
  const t = text.trim().toLowerCase().replace(/,/g, ' ').replace(/\s+/g, ' ')
  if (!t) return { visited_on: null, date_kind: null }
  const thisYear = today.getFullYear()
  const full = (y: string) => (y.length === 4 ? Number(y) : Number(y) + (2000 + Number(y) > thisYear ? 1900 : 2000))
  const make = (kind: DateKind, year: number, month = 1, day = 1): RoughDate | null => {
    const d = new Date(year, month - 1, day)
    if (year < FIRST_YEAR || d > today || d.getMonth() !== month - 1 || d.getDate() !== day) return null
    return { visited_on: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, date_kind: kind }
  }
  const monthOf = (name: string) => LONG_MONTHS.findIndex((m) => m.toLowerCase().startsWith(name)) + 1

  let m = /^(?:(about|around|circa|roughly|maybe|c\.?|~) ?)?(\d{4})$/.exec(t)
  if (m) return make(m[1] ? 'about' : 'year', Number(m[2]))
  m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t)
  if (m) return make('day', Number(m[1]), Number(m[2]), Number(m[3]))
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(t) // day first
  if (m) return make('day', full(m[3]), Number(m[2]), Number(m[1]))
  m = /^(\d{1,2})[/.-](\d{4})$/.exec(t)
  if (m) return Number(m[1]) >= 1 ? make('month', Number(m[2]), Number(m[1])) : null
  m = /^(?:(\d{1,2})(?:st|nd|rd|th)? )?([a-z]{3,9})\.? (\d{4}|\d{2})$/.exec(t)
  if (m) {
    const month = monthOf(m[2])
    if (!month) return null
    return m[1] ? make('day', full(m[3]), month, Number(m[1])) : make('month', full(m[3]), month)
  }
  return null
}
