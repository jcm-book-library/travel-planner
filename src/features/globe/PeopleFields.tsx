import { useState } from 'react'
import { parsePeople } from './logic'
import type { Visit } from './types'

type People = Pick<Visit, 'people' | 'others'>

/** What's typed about who was there, and what it comes to. */
export function usePeople(start: People, known: string[]) {
  const [text, setText] = useState((start.people ?? []).join(', '))
  const [others, setOthers] = useState(start.others ? String(start.others) : '')
  const [alone, setAlone] = useState(start.people !== null && !start.people.length && !start.others)
  const names = parsePeople(text, known)
  const rest = Number(others) || null
  const value: People = { people: alone ? [] : names.length || rest ? names : null, others: alone ? null : rest }
  return { text, setText, others, setOthers, alone, setAlone, names, value }
}

interface Props {
  id: string
  who: ReturnType<typeof usePeople>
  /** Names used before, so nobody ends up spelt two ways. */
  known: string[]
  placeholder?: string
}

export default function PeopleFields({ id, who, known, placeholder = 'Names, with commas between' }: Props) {
  const { text, setText, others, setOthers, alone, setAlone, names } = who
  return (
    <>
      <label htmlFor={`${id}-people`}>Who with</label>
      <input
        id={`${id}-people`}
        className="field"
        autoComplete="off"
        autoCapitalize="words"
        placeholder={alone ? 'On my own' : placeholder}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setAlone(false)
        }}
      />
      <div className="chips chips-wrap" role="group" aria-label="Who with">
        <button
          type="button"
          className="chip"
          aria-pressed={alone}
          onClick={() => {
            setAlone(!alone)
            setText('')
            setOthers('')
          }}
        >
          On my own
        </button>
        {known
          .filter((k) => !names.includes(k))
          .slice(0, 8)
          .map((k) => (
            <button
              key={k}
              type="button"
              className="chip"
              onClick={() => {
                setText([...names, k].join(', '))
                setAlone(false)
              }}
            >
              + {k}
            </button>
          ))}
      </div>

      <label htmlFor={`${id}-others`}>And how many others?</label>
      <input
        id={`${id}-others`}
        className="field"
        inputMode="numeric"
        placeholder="e.g. 11 (optional)"
        value={others}
        onChange={(e) => {
          setOthers(e.target.value.replace(/\D/g, '').slice(0, 4))
          setAlone(false)
        }}
      />
    </>
  )
}
