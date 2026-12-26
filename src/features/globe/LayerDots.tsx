export type Layer = 'been' | 'next' | 'want' | 'unable' | 'unesco' | 'trips'

export const LAYERS: [Layer, string][] = [
  ['been', 'Visited'],
  ['next', 'Next trip'],
  ['want', 'Want to go'],
  ['unable', 'Unable to go'],
  ['unesco', 'UNESCO sites'],
  ['trips', 'My trips'],
]

interface Props {
  layer: Layer | null
  counts: Record<Layer, number>
  /** How many UNESCO sites there are; 0 leaves their dot out. */
  sites: number
  onChange: (l: Layer | null) => void
}

/** One dot per colour: tap to light up just those, tap again for everything. */
export default function LayerDots({ layer, counts, sites, onChange }: Props) {
  const total = (l: Layer) =>
    l === 'trips' ? `${counts[l]} ${counts[l] === 1 ? 'trip' : 'trips'}` : l === 'unesco' ? `${counts[l]} of ${sites.toLocaleString('en-AU')}` : `${counts[l]} ${counts[l] === 1 ? 'country' : 'countries'}`
  return (
    <div className="layer-row">
      <div className="layer-dots" role="group" aria-label="Show only">
        {LAYERS.filter(([key]) => (key !== 'unesco' || sites > 0) && (key !== 'trips' || counts.trips > 0)).map(([key, name]) => (
          <button key={key} type="button" aria-label={name} aria-pressed={layer === key} onClick={() => onChange(layer === key ? null : key)}>
            <span className="layer-dot">
              <span className={`swatch swatch-${key}`} />
            </span>
            <span className="layer-name">{name}</span>
            <span className="layer-count">{total(key)}</span>
          </button>
        ))}
      </div>
      <p className="layer-label" role="status">
        {layer && (
          <>
            <strong>{LAYERS.find(([k]) => k === layer)![1]}</strong>
            <br />
            {total(layer)}
          </>
        )}
      </p>
    </div>
  )
}
