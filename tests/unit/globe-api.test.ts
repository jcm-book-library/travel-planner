import { expect, it, vi } from 'vitest'

const reply = vi.hoisted(() => ({ log_visits: {} as object }))
vi.mock('../../src/lib/supabase', () => {
  const rows: Record<string, unknown[]> = {
    log_places: [{ id: 'p', name: 'Madeupton', kind: 'town', country_code: null, lat: null, lng: null, years: [2014], note: null, owner_id: 'me' }],
  }
  const query = (table: string) => {
    const q: Record<string, unknown> = {}
    for (const f of ['select', 'eq', 'is', 'order', 'range']) q[f] = () => q
    const answer = table === 'log_visits' ? reply.log_visits : { data: rows[table] ?? [], error: null }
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
