import { formatDate, formatWhen, formatYears, parseWhen } from '../../src/lib/dates'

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

describe('rough dates', () => {
  const today = new Date(2026, 11, 26)
  const read = (t: string) => {
    const r = parseWhen(t, today)
    return r && [r.visited_on, r.date_kind]
  }
  it('reads a day, a month, a year or about a year', () => {
    for (const t of ['14 Mar 2017', '14 march 17', '14th Mar 2017', '14/3/17', '14/03/2017', '2017-03-14']) {
      expect(read(t), t).toEqual(['2017-03-14', 'day'])
    }
    for (const t of ['Mar 2017', 'march 17', '3/2017']) expect(read(t), t).toEqual(['2017-03-01', 'month'])
    expect(read('Sept 1998')).toEqual(['1998-09-01', 'month'])
    expect(read('2017')).toEqual(['2017-01-01', 'year'])
    for (const t of ['about 1998', 'around 1998', '~1998', 'c. 1998']) expect(read(t), t).toEqual(['1998-01-01', 'about'])
    expect(read('  ')).toEqual([null, null])
    expect(read('Mar 98')).toEqual(['1998-03-01', 'month'])
  })
  it('turns away what it cannot read or what has not happened', () => {
    for (const t of ['31 Feb 2017', 'banana', 'ma 2017', '2027', '27 Dec 2026', '13/2017', '0/2017', '14 Mar', '1850']) expect(read(t), t).toBeNull()
    expect(read('26 Dec 2026')).toEqual(['2026-12-26', 'day'])
  })
  it('shows them short, or spelt out, and reads back what it spelt out', () => {
    const show = (t: string, long = false) => formatWhen(parseWhen(t, today)!, long)
    expect([show('14/3/17'), show('3/2017'), show('2017'), show('c 1998'), show('')]).toEqual(['14 Mar 17', 'Mar 17', '2017', 'About 1998', 'No date'])
    for (const t of ['14/3/2017', '3/2017', '2017', 'about 1998', '3/1998']) expect(show(show(t, true), true)).toBe(show(t, true))
  })
})
