import { expect, it, vi } from 'vitest'

const reply = vi.hoisted(() => ({ log_visits: {} as object, trip_details: { data: [], error: null } as object }))
vi.mock('../../src/lib/supabase', () => {
  const rows: Record<string, unknown[]> = {
    log_places: [{ id: 'p', name: 'Madeupton', kind: 'town', country_code: null, lat: null, lng: null, years: [2014], note: null, owner_id: 'me' }],
  }
  rows.trips = [
    { id: 't', name: 'Made-up loop', start_date: '2017-03-01' },
    { id: 'c', name: 'From the Companion', start_date: '2027-02-10' },
  ]
  const query = (table: string) => {
    const q: Record<string, unknown> = {}
    for (const f of ['select', 'eq', 'is', 'order', 'range']) q[f] = () => q
    const answer = table === 'log_visits' ? reply.log_visits : table === 'trip_details' ? reply.trip_details : { data: rows[table] ?? [], error: null }
    q.then = (done: (v: unknown) => unknown) => Promise.resolve(answer).then(done)
    return q
  }
  return { isConfigured: true, supabase: { from: query } }
})
import { loadGlobe } from '../../src/features/globe/globeApi'

it('still loads places when P005_visits.sql has not been run', async () => {
  reply.log_visits = { data: null, error: { code: 'PGRST205', message: 'no such table' } }
  const g = await loadGlobe()
  expect(g.visits).toBeNull()
  expect(g.places).toEqual([
    { id: 'p', name: 'Madeupton', kind: 'town', country_code: null, lat: null, lng: null, years: [2014], note: null, times_about: null },
  ])
})

it('still loads places when the visits table is not open to the app', async () => {
  reply.log_visits = { data: null, error: { code: '42501', message: 'permission denied for table log_visits' } }
  const g = await loadGlobe()
  expect(g.visits).toBeNull()
  expect(g.places).toHaveLength(1)
})

it('any other problem with the visits is an error', async () => {
  reply.log_visits = { data: null, error: { code: '500', message: 'broken' } }
  await expect(loadGlobe()).rejects.toBeTruthy()
})

it('still loads places and visits when P006_trips.sql has not been run', async () => {
  // Without P006 a visit has no trip columns at all.
  reply.log_visits = { data: [{ id: 'v', place_id: 'p', visited_on: null, date_kind: null, people: null, others: null, note: null }], error: null }
  reply.trip_details = { data: null, error: { code: 'PGRST205', message: 'no such table' } }
  const g = await loadGlobe()
  expect(g.trips).toBeNull()
  expect(g.visits).toEqual([{ id: 'v', place_id: 'p', visited_on: null, date_kind: null, people: null, others: null, note: null, trip_id: null, trip_sort: null }])
})

it('puts a trip together with its details, and copes with a Companion trip that has none', async () => {
  reply.trip_details = { data: [{ trip_id: 't', date_kind: 'month', purpose: 'a wedding', people: ['Maya'], others: 11 }], error: null }
  const g = await loadGlobe()
  expect(g.trips).toEqual([
    { id: 't', name: 'Made-up loop', visited_on: '2017-03-01', date_kind: 'month', purpose: 'a wedding', people: ['Maya'], others: 11 },
    { id: 'c', name: 'From the Companion', visited_on: '2027-02-10', date_kind: 'day', purpose: null, people: null, others: null },
  ])
})
