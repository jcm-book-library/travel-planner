import { formatDate, formatYears } from '../../src/lib/dates'

describe('formatDate', () => {
  it('formats a calendar date string without timezone shift', () => {
    expect(formatDate('2026-10-19')).toBe('19 Oct 26')
    expect(formatDate('2027-02-05')).toBe('5 Feb 27')
  })
  it('formats a Date object', () => {
    expect(formatDate(new Date(2026, 9, 19))).toBe('19 Oct 26')
  })
})

describe('formatYears', () => {
  it('sorts and removes duplicates', () => {
    expect(formatYears([2024, 2016, 2024])).toBe('2016, 2024')
  })
})
