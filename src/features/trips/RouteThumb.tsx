import type { Point } from '../globe/types'
import { boxAround } from './logic'

const SIZE = 64
const EDGE = 8

/** The shape of a route, small. */
export default function RouteThumb({ points }: { points: Point[] }) {
  if (!points.length) return <span className="route-thumb" />
  const [w, s, e, n] = boxAround(points.map((p) => [p.lng, p.lat]))
  const squash = Math.cos((((s + n) / 2) * Math.PI) / 180)
  const scale = (SIZE - 2 * EDGE) / Math.max((e - w) * squash, n - s, 0.01)
  const at = points.map(({ lng, lat }) => [
    SIZE / 2 + ((lng < w ? lng + 360 : lng) - (w + e) / 2) * squash * scale,
    SIZE / 2 - (lat - (s + n) / 2) * scale,
  ])
  return (
    <svg className="route-thumb" viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
      <polyline points={at.map((p) => p.map((c) => c.toFixed(1)).join()).join(' ')} />
      {at.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3.4" />
      ))}
    </svg>
  )
}
