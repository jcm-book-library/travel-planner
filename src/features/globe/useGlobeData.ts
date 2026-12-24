import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { COUNTRIES, UK_NATIONS } from '../../lib/countries'
import { isConfigured } from '../../lib/supabase'
import { useSession } from '../auth/useSession'
import { cachedNotes } from '../notes/cache'
import { listMyNotes } from '../notes/notesApi'
import type { Note } from '../notes/types'
import { insertRow, loadGlobe, softDelete, updateRow, type GlobeRows } from './globeApi'
import { countriesFrom } from './logic'
import type { LogPlace, Mark } from './types'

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
const empty = (): Data => ({ items: isConfigured ? [] : localItems(), marks: [], places: [], been: [], notes: [] })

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
  const [loadFailed, setLoadFailed] = useState(false)
  const latest = useRef(0)

  const reload = useCallback(async () => {
    if (!isConfigured || !userId) return
    const mine = ++latest.current
    try {
      const [rows, notes] = await Promise.all([loadGlobe(), listMyNotes(userId)])
      if (mine !== latest.current) return // a newer change or load has overtaken this one
      setData({ ...rows, notes })
      setLoaded(true)
      setLoadFailed(false)
    } catch {
      if (mine === latest.current) setLoadFailed(true)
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

  const actions = useMemo(
    () => ({
      /** Tick, change or (with null) clear a country. */
      setMark: (itemId: string, current: Mark | undefined, next: Pick<Mark, 'state' | 'years'> | null) => {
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
        const { id, ...rest } = place
        return commit(
          () => (isNew ? insertRow('log_places', place) : updateRow('log_places', id, rest)),
          (d) => ({
            ...d,
            places: [...d.places.filter((p) => p.id !== id), place].sort((a, b) => a.name.localeCompare(b.name)),
          }),
        )
      },
      removePlace: (id: string) =>
        commit(
          () => softDelete('log_places', id),
          (d) => ({ ...d, places: d.places.filter((p) => p.id !== id) }),
        ),
    }),
    [commit],
  )

  return { data, loaded, loadFailed, reload, ...actions }
}
