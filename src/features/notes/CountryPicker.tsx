import { useState } from 'react'
import { COUNTRIES, countryName, flagEmoji, TICKABLE } from '../../lib/countries'

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function countryText(code: string): string {
  return `${flagEmoji(code)} ${countryName(code) || code}`.trim()
}

interface ListProps {
  noneLabel?: string
  /** Offer the UK as its four countries, for ticking. */
  splitUk?: boolean
  onPick: (code: string | null) => void
}

export function CountryList({ noneLabel, splitUk = false, onPick }: ListProps) {
  const choices = splitUk ? TICKABLE : COUNTRIES
  const [query, setQuery] = useState('')
  const q = fold(query.trim())
  const matches = q
    ? choices.filter(
        ([code, name]) => fold(name).includes(q) || (code.startsWith('GB-') && 'united kingdom uk great britain'.includes(q)),
      )
    : choices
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
