import { describe, expect, it } from 'vitest'
import type { DateKind } from '../../src/lib/dates'
import type { LogPlace, Trip, Visit } from '../../src/features/globe/types'
import { yearsOf, visitsTo } from '../../src/features/globe/logic'
import { boxAround, matchStops, peopleOf, releaseStops, routeLines, routeOf, stopsOf, timesBeen, tripsByYear, whenOf, type Stop } from '../../src/features/trips/logic'

// All made up.
const visit = (id: string, place_id: string, on: string | null = null, kind: DateKind | null = on ? 'year' : null, more: Partial<Visit> = {}): Visit => ({
  id, place_id, visited_on: on, date_kind: kind, people: null, others: null, note: null, trip_id: null, trip_sort: null, ...more,
})
const trip = (id: string, on: string | null, kind: DateKind | null, more: Partial<Trip> = {}): Trip => ({
  id, name: id, visited_on: on, date_kind: kind, purpose: null, people: null, others: null, ...more,
})
const place = (id: string, lng: number, lat: number): LogPlace => ({
  id, name: id, kind: 'town', country_code: null, lat, lng, years: [], note: null, times_about: null,
})
const stop = (id: string, at: string, saved = false): Stop => ({ id, place: place(at, 0, 0), saved })
const march = trip('t', '2017-03-14', 'day', { people: ['Maya'], others: 11 })

describe('a visit on a trip', () => {
  it('takes the date and people of the trip when it has none', () => {
    const v = visit('v', 'p', null, null, { trip_id: 't' })
    expect(whenOf(v, march)).toEqual({ visited_on: '2017-03-01', date_kind: 'month' }) // not the exact day
    expect(peopleOf(v, march)).toMatchObject({ people: ['Maya'], others: 11 })
    expect(peopleOf({ ...v, people: [] }, march)).toMatchObject({ people: [], others: null })
    expect(yearsOf([v], [march])).toEqual([2017])
  })
  it('keeps its own date, unless the trip only makes it more exact', () => {
    expect(whenOf(visit('v', 'p', '2017-01-01'), march).date_kind).toBe('month')
    expect(whenOf(visit('v', 'p', '2016-01-01'), march)).toEqual({ visited_on: '2016-01-01', date_kind: 'year' })
    expect(whenOf(visit('v', 'p', '2017-03-20', 'day'), march)).toEqual({ visited_on: '2017-03-20', date_kind: 'day' })
    expect(whenOf(visit('v', 'p', '2017-03-20', 'day'), undefined).visited_on).toBe('2017-03-20')
  })
  it('sorts by the trip date, and counts a round trip once', () => {
    const vs = [visit('a', 'p', '2015-01-01'), visit('b', 'p', null, null, { trip_id: 't' }), visit('c', 'p', null, null, { trip_id: 't' })]
    expect(visitsTo(vs, 'p', [march]).map((v) => v.id)).toEqual(['b', 'c', 'a'])
    expect(timesBeen(vs)).toBe(2)
  })
})

describe('making a trip', () => {
  const ids = (stops: Stop[], visits: Visit[], date: Parameters<typeof matchStops>[2]) => matchStops(stops, visits, date).map((m) => m.visit?.id ?? null)
  it('uses the visit already there, so it is not counted twice', () => {
    const visits = [visit('y17', 'p', '2017-01-01'), visit('y15', 'p', '2015-01-01')]
    expect(ids([stop('s', 'p')], visits, march)).toEqual(['y17'])
    // The second time through is a new visit.
    expect(ids([stop('s', 'p'), stop('s2', 'q'), stop('s3', 'p')], visits, march)).toEqual(['y17', null, null])
  })
  it('leaves alone visits from another time, another trip, or when the trip has no date', () => {
    expect(ids([stop('s', 'p')], [visit('v', 'p', '2015-01-01')], march)).toEqual([null])
    expect(ids([stop('s', 'p')], [visit('v', 'p', '2017-01-01', 'year', { trip_id: 'x' })], march)).toEqual([null])
    expect(ids([stop('s', 'p')], [visit('v', 'p', '2017-01-01')], trip('t', null, null))).toEqual([null])
    expect(ids([stop('s', 'p')], [visit('v', 'p', '2017-09-01', 'month')], march)).toEqual([null])
  })
  it('allows for rough dates and trips over New Year', () => {
    expect(ids([stop('s', 'p')], [visit('v', 'p', '1999-01-01')], trip('t', '1998-01-01', 'about'))).toEqual(['v'])
    expect(ids([stop('s', 'p')], [visit('v', 'p', '2018-01-01', 'month')], trip('t', '2017-12-01', 'month'))).toEqual(['v'])
  })
  it('keeps saved stops as they are', () => {
    const on = visit('v', 'p', null, null, { trip_id: 't' })
    expect(ids([stop('v', 'p', true)], [on, visit('w', 'p', '2017-01-01')], march)).toEqual(['v'])
  })
  it('taking a stop off keeps what I wrote and drops what I did not', () => {
    const t = { trip_id: 't', trip_sort: 1 }
    const vs = [visit('bare', 'p', null, null, t), visit('year', 'p', '2017-01-01', 'year', t), visit('note', 'p', null, null, { ...t, note: 'x' }), visit('kept', 'p', null, null, t)]
    const left = releaseStops(vs, 't', new Set(['kept']))
    expect(left.map((v) => [v.id, v.trip_id])).toEqual([['year', null], ['note', null], ['kept', 't']])
  })
})

it('lists trips by year, rough ones and undated ones too', () => {
  const list = tripsByYear([trip('a', '2015-01-01', 'year'), trip('b', null, null), trip('c', '1998-01-01', 'about'), trip('d', '2017-02-01', 'month'), march])
  expect(list.map((g) => [g.heading, g.trips.map((t) => t.id)])).toEqual([
    ['2017', ['t', 'd']], ['2015', ['a']], ['About 1998', ['c']], ['No date', ['b']],
  ])
})

describe('routes', () => {
  it('join the stops in order, skipping places without a pin', () => {
    const visits = [visit('2', 'q', null, null, { trip_id: 't', trip_sort: 2 }), visit('1', 'p', null, null, { trip_id: 't', trip_sort: 1 }), visit('3', 'r', null, null, { trip_id: 't', trip_sort: 3 })]
    expect(stopsOf(visits, 't').map((v) => v.id)).toEqual(['1', '2', '3'])
    const places = [place('p', 10, 50), { ...place('q', 0, 0), lat: null, lng: null }, place('r', 12, 48)]
    expect(routeOf(march, visits, places).points).toEqual([{ lat: 50, lng: 10 }, { lat: 48, lng: 12 }])
  })
  it('go the short way over the Pacific, cut at the edge of the map', () => {
    const lines = routeLines([{ lng: 170, lat: -10 }, { lng: -160, lat: -10 }])
    expect(lines).toHaveLength(2)
    expect(lines[0].at(-1)![0]).toBe(180)
    expect(lines[1][0][0]).toBe(-180)
    expect(lines[0].at(-1)![1]).toBeCloseTo(lines[1][0][1])
    expect(boxAround([[170, -10], [-160, -10]])).toEqual([170, -10, 200, -10])
  })
  it('curve on long hops, and cope with one stop or the same stop twice', () => {
    const [line] = routeLines([{ lng: 0, lat: 50 }, { lng: 90, lat: 50 }])
    expect(Math.max(...line.map((p) => p[1]))).toBeGreaterThan(55)
    expect(routeLines([{ lng: 1, lat: 1 }])).toEqual([])
    expect(routeLines([{ lng: 1, lat: 1 }, { lng: 1, lat: 1 }]).flat().every((p) => p.every(Number.isFinite))).toBe(true)
  })
})
