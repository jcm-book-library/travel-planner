import type { Look } from './GlobeMap'

/** A picture of the other look: tap to swap. */
export default function LookButton({ look, onChange }: { look: Look; onChange: (l: Look) => void }) {
  const other: Look = look === 'plain' ? 'satellite' : 'plain'
  const [sea, land, far] = other === 'satellite' ? ['#0b2a4d', '#5f7a3d', '#b89a5e'] : ['#143553', '#3fc47a', '#6d7a89']
  const name = other === 'satellite' ? 'Satellite' : 'Plain map'
  return (
    <button type="button" className="round-btn" aria-label={name} title={name} onClick={() => onChange(other)}>
      <svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true">
        <circle cx="19" cy="19" r="18" fill={sea} />
        <path d="M8 9c5-4 11-3 12 1s-4 4-4 8 5 4 4 9-6 6-8 3-1-6-4-9-3-9 0-12z" fill={land} />
        <path d="M26 11c4 1 7 5 7 9s-4 8-6 6-1-5-3-8 0-7 2-7z" fill={far} />
      </svg>
    </button>
  )
}
