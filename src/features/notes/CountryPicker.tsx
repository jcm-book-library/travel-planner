import { useState } from 'react'
import { COUNTRIES, countryName, flagEmoji } from '../../lib/countries'

// Old codes that repeat a country under its former letters; not offered.
const CHOICES = COUNTRIES

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function countryText(code: string): string {
  return `${flagEmoji(code)} ${countryName(code) || code}`
}

export function CountryList({ noneLabel, onPick }: { noneLabel?: string; onPick: (code: string | null) => void }) {
  const [query, setQuery] = useState('')
  const q = fold(query.trim())
  const matches = q ? CHOICES.filter(([, name]) => fold(name).includes(q)) : CHOICES
  return (
    <div className="country-list">
      <input
        className="field"
        type="search"
        aria-label="Search countries"
        placeholder="Type a country…"
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault()
        }}
      />
      <ul>
        {noneLabel && (
          <li>
            <button type="button" onClick={() => onPick(null)}>
              {noneLabel}
            </button>
          </li>
        )}
        {matches.map(([code]) => (
          <li key={code}>
            <button type="button" onClick={() => onPick(code)}>
              {countryText(code)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
