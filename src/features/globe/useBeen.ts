import { useCallback, useEffect, useMemo, useState } from 'react'
import { countBeen, flaggedCodes, splitUk, wantedCodes } from './logic'
import type { GlobeRows } from './globeApi'
import { countryAt, loadWorld, type World } from './world'

interface Spot {
  country_code: string | null
  lat: number | null
  lng: number | null
}

/** Where I've been, want to go and am going next, with the UK as its four countries. */
export function useBeen(data: GlobeRows) {
  // The shapes tell which part of the UK a pin is in. The map shows its own message if they won't load.
  const [world, setWorld] = useState<World | null>(null)
  useEffect(() => {
    loadWorld().then(setWorld, () => {})
  }, [])

  const codeOf = useCallback(
    (r: Spot) => {
      if (r.country_code !== 'GB' || !world || r.lat === null || r.lng === null) return r.country_code
      const at = countryAt(world, r.lng, r.lat)
      return at?.startsWith('GB-') ? at : 'GB'
    },
    [world],
  )

  const been = useMemo(() => {
    const uk = data.items.find((i) => i.item_key === 'GB')?.id
    const pinned = data.places.map((p) => ({ country_code: codeOf(p) ?? '', years: p.years }))
    return splitUk(data.been, pinned, data.marks.some((m) => m.list_item_id === uk && m.state === 'been'))
  }, [data.been, data.places, data.items, data.marks, codeOf])
  const next = useMemo(() => flaggedCodes(data.items, data.marks, 'next_trip'), [data.items, data.marks])
  const unable = useMemo(() => flaggedCodes(data.items, data.marks, 'unable'), [data.items, data.marks])
  const want = useMemo(
    () => wantedCodes(data.items, data.marks, been).filter((c) => !next.includes(c)),
    [data.items, data.marks, been, next],
  )
  const counts = useMemo(
    () => countBeen(been, new Set(data.items.filter((i) => i.extra.un).map((i) => i.item_key))),
    [been, data.items],
  )
  return { been, want, next, unable, counts, codeOf }
}
