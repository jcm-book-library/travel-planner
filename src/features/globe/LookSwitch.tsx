import type { Look } from './GlobeMap'

const LOOKS: [Look, string][] = [
  ['plain', 'Plain'],
  ['satellite', 'Satellite'],
]

export default function LookSwitch({ look, onChange }: { look: Look; onChange: (l: Look) => void }) {
  return (
    <div className="look-switch" role="group" aria-label="Map look">
      {LOOKS.map(([key, label]) => (
        <button key={key} type="button" className="chip" aria-pressed={look === key} onClick={() => onChange(key)}>
          {label}
        </button>
      ))}
    </div>
  )
}
