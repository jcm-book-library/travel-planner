import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { COUNTRIES, UK_NATIONS } from '../../lib/countries'
import { isConfigured } from '../../lib/supabase'
import { useSession } from '../auth/useSession'
import { cachedNotes } from '../notes/cache'
import { listMyNotes } from '../notes/notesApi'
import type { Note } from '../notes/types'
import { insertRow, loadGlobe, softDelete, updateRow, type GlobeRows } from './globeApi'
import { countriesFrom, yearsOf } from './logic'
import type { LogPlace, Mark, MarkChange, Visit } from './types'

export const newVisit = (place_id: string): Visit => ({
  id: crypto.randomUUID(),
  place_id,
  visited_on: null,
  date_kind: null,
  people: null,
  others: null,
  note: null,
})

interface Data extends GlobeRows {
  notes: Note[]
}

// Without a database every country can still be ticked, in memory only.
const NOT_UN = new Set(['HK', 'MO', 'GL', 'VA']) // enough for trying things out
const localItems = () =>
  [...COUNTRIES, ...UK_NATIONS].map(([code]) => ({
    id: code,
    item_key: code,
    extra: { un: code.length === 2 && !NOT_UN.has(code) },
  }))
const empty = (): Data => ({ items: isConfigured ? [] : localItems(), marks: [], places: [], been: [], visits: [], notes: [] })

/** The place's years follow its visits, as they do in the database. */
function withVisits(d: Data, visits: Visit[], placeId: string): Data {
  const years = yearsOf(visits.filter((v) => v.place_id === placeId))
  return { ...d, visits, places: d.places.map((p) => (p.id === placeId ? { ...p, years } : p)) }
}

// Kept between visits to the tab; without a database it is the only copy.
let cache: { userId: string; data: Data } | null = null

export function useGlobeData() {
  const { session } = useSession()
  const userId = isConfigured ? (session?.user.id ?? null) : 'local'
  const [data, setData] = useState<Data>(() => ({
    ...(cache && (!userId || cache.userId === userId) ? cache.data : empty()),
    notes: cachedNotes(userId),
  }))
  const [loaded, setLoaded] = useState(!isConfigured)
  const [loadFailed, setLoadFailed] = useState<string | null>(null)
  const latest = useRef(0)

  const reload = useCallback(async () => {
    if (!isConfigured || !userId) return
    const mine = ++latest.current
    try {
      const [rows, notes] = await Promise.all([loadGlobe(), listMyNotes(userId)])
      if (mine !== latest.current) return // a newer change or load has overtaken this one
      setData({ ...rows, notes })
      setLoaded(true)
      setLoadFailed(null)
    } catch (e) {
      // The code is shown, so a screenshot says what went wrong.
      if (mine === latest.current) setLoadFailed((e as { code?: string }).code || 'no answer')
    }
  }, [userId])

  useEffect(() => {
    void reload()
    const onFocus = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) void reload()
    }
    document.addEventListener('visibilitychange', onFocus)
    window.addEventListener('online', onFocus)
    return () => {
      document.removeEventListener('visibilitychange', onFocus)
      window.removeEventListener('online', onFocus)
    }
  }, [reload])

  useEffect(() => {
    if (userId) cache = { userId, data }
  }, [userId, data])

  // Save, show it, then let the database recount the countries (trips count too).
  const commit = useCallback(
    async (save: () => Promise<void>, apply: (d: Data) => Data) => {
      if (isConfigured) await save()
      latest.current++
      setData((d) => {
        const next = apply(d)
        return isConfigured ? next : { ...next, been: countriesFrom(next.items, next.marks, next.places) }
      })
      void reload()
    },
    [reload],
  )

  const ready = data.visits !== null
  const actions = useMemo(
    () => ({
      /** Tick, change or (with null) clear a country. */
      setMark: (itemId: string, current: Mark | undefined, next: MarkChange | null) => {
        if (!next) {
          if (!current) return Promise.resolve()
          return commit(
            () => softDelete('marks', current.id),
            (d) => ({ ...d, marks: d.marks.filter((m) => m.id !== current.id) }),
          )
        }
        if (current) {
          return commit(
            () => updateRow('marks', current.id, next),
            (d) => ({ ...d, marks: d.marks.map((m) => (m.id === current.id ? { ...m, ...next } : m)) }),
          )
        }
        const mark: Mark = { id: crypto.randomUUID(), list_item_id: itemId, ...next }
        return commit(
          () => insertRow('marks', mark),
          (d) => ({ ...d, marks: [...d.marks, mark] }),
        )
      },
      savePlace: (place: LogPlace, isNew: boolean) => {
        const { id, times_about, years, ...rest } = place
        // Before P005 has been run, a place has only its years.
        const fields = ready ? { ...rest, times_about } : { ...rest, years }
        // Years typed on a new place are its first visits.
        const visits: Visit[] = isNew && ready ? years.map((y) => ({ ...newVisit(id), visited_on: `${y}-01-01`, date_kind: 'year' })) : []
        return commit(
          async () => {
            if (!isNew) return updateRow('log_places', id, fields)
            await insertRow('log_places', { id, ...fields })
            if (visits.length) await insertRow('log_visits', visits)
          },
          (d) => ({
            ...d,
            places: [...d.places.filter((p) => p.id !== id), place].sort((a, b) => a.name.localeCompare(b.name)),
            visits: d.visits && [...d.visits, ...visits],
          }),
        )
      },
      saveVisit: (visit: Visit, isNew: boolean) => {
        const { id, ...rest } = visit
        return commit(
          () => (isNew ? insertRow('log_visits', [visit]) : updateRow('log_visits', id, rest)),
          (d) => withVisits(d, [...(d.visits ?? []).filter((v) => v.id !== id), visit], visit.place_id),
        )
      },
      removeVisit: (visit: Visit) =>
        commit(
          () => softDelete('log_visits', visit.id),
          (d) => withVisits(d, (d.visits ?? []).filter((v) => v.id !== visit.id), visit.place_id),
        ),
      removePlace: (id: string) =>
        commit(
          () => softDelete('log_places', id),
          (d) => ({ ...d, places: d.places.filter((p) => p.id !== id) }),
        ),
    }),
    [commit, ready],
  )

  return { data, loaded, loadFailed, reload, ...actions }
}
