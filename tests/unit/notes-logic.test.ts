import { vi } from 'vitest'
import { makeNote, parseQuickAdd, parseTags } from '../../src/features/notes/capture'
import { filterNotes, groupNotes, knownTags } from '../../src/features/notes/filter'
import { addToOutbox, flushOutbox, readOutbox } from '../../src/features/notes/outbox'
import type { Note } from '../../src/features/notes/types'

function note(p: Partial<Note>): Note {
  return {
    id: crypto.randomUUID(), owner_id: 'me', shared_trip_id: null, title: 'x', kind: 'note', notes: null,
    url: null, tags: [], lat: null, lng: null, country_code: null, place_label: null, status: 'inbox',
    starred: false, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', deleted_at: null, ...p,
  }
}

describe('quick add', () => {
  it('keeps plain text and the chosen kind', () => {
    expect(parseQuickAdd('  Pho near the market ', 'restaurant')).toEqual({ title: 'Pho near the market', kind: 'restaurant', url: null })
  })
  it('turns a pasted address into a link note', () => {
    expect(parseQuickAdd('https://www.example.com/food/')).toEqual({ title: 'example.com/food', kind: 'link', url: 'https://www.example.com/food/' })
    expect(parseQuickAdd('www.example.com')).toEqual({ title: 'example.com', kind: 'link', url: 'https://www.example.com' })
  })
  it('does not treat a sentence with a link in it as a link', () => {
    expect(parseQuickAdd('see https://example.com later').kind).toBe('note')
  })
  it('makes a note with a phone-made id and time', () => {
    const n = makeNote('Night market', 'activity', new Date('2026-12-24T01:02:03Z'))
    expect(n.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(n.created_at).toBe('2026-12-24T01:02:03.000Z')
  })
})

describe('tags', () => {
  it('splits, trims, drops # and duplicates', () => {
    expect(parseTags('food, #rainy day, Food,, ')).toEqual(['food', 'rainy day'])
  })
  it('suggests the most used tags first', () => {
    const ns = [note({ tags: ['food', 'cheap'] }), note({ tags: ['Food'] }), note({ tags: ['art'] })]
    expect(knownTags(ns)).toEqual(['food', 'art', 'cheap'])
  })
})

describe('filter and groups', () => {
  const ns = [
    note({ title: 'Pho', kind: 'restaurant', country_code: 'VN', tags: ['food'] }),
    note({ title: 'Museum', kind: 'activity', status: 'keep', notes: 'rainy day' }),
    note({ title: 'Old bar', kind: 'restaurant', status: 'done' }),
    note({ title: 'Lookout', kind: 'place', starred: true, status: 'keep' }),
  ]
  it('hides done and dropped unless asked', () => {
    expect(filterNotes(ns, {}).map((n) => n.title)).toEqual(['Pho', 'Museum', 'Lookout'])
    expect(filterNotes(ns, { showClosed: true })).toHaveLength(4)
  })
  it('filters by kind, country, tag and search', () => {
    expect(filterNotes(ns, { kind: 'restaurant' }).map((n) => n.title)).toEqual(['Pho'])
    expect(filterNotes(ns, { country: 'VN' })).toHaveLength(1)
    expect(filterNotes(ns, { tag: 'FOOD' })).toHaveLength(1)
    expect(filterNotes(ns, { query: 'rainy' }).map((n) => n.title)).toEqual(['Museum'])
  })
  it('groups starred first, then by status, without empty groups', () => {
    expect(groupNotes(ns).map((g) => [g.key, g.notes.length])).toEqual([['starred', 1], ['inbox', 1], ['keep', 1], ['done', 1]])
  })
})

describe('outbox', () => {
  beforeEach(() => localStorage.clear())
  const a = makeNote('A')
  const b = makeNote('B')
  const c = makeNote('C')

  it('queues each note once', () => {
    addToOutbox(a)
    addToOutbox(a)
    addToOutbox(b)
    expect(readOutbox().map((n) => n.title)).toEqual(['A', 'B'])
  })
  it('sends in order and treats "already there" as sent', async () => {
    ;[a, b].forEach(addToOutbox)
    const send = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ code: '23505', message: 'duplicate key' })
    expect(await flushOutbox(send)).toEqual({ sent: 2, remaining: 0 })
    expect(send.mock.calls.map((c) => c[0].title)).toEqual(['A', 'B'])
    expect(localStorage.getItem('tp_outbox')).toBeNull()
  })
  it('stops at a network failure and keeps the rest', async () => {
    ;[a, b, c].forEach(addToOutbox)
    const send = vi.fn().mockResolvedValueOnce(null).mockRejectedValueOnce(new TypeError('Failed to fetch'))
    expect(await flushOutbox(send)).toEqual({ sent: 1, remaining: 2 })
    expect(readOutbox().map((n) => n.title)).toEqual(['B', 'C'])
  })
  it('survives broken storage', () => {
    localStorage.setItem('tp_outbox', '{not json')
    expect(readOutbox()).toEqual([])
  })
})
