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
