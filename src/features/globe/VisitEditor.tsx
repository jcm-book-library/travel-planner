import { useState } from 'react'
import { formatWhen, parseWhen } from '../../lib/dates'
import Sheet from '../notes/Sheet'
import { parsePeople } from './logic'
import type { Visit } from './types'

interface Props {
  visit: Visit
  isNew: boolean
  placeName: string
  /** Names used before, so nobody ends up spelt two ways. */
  known: string[]
  lockedReason: string | null
  onSave: (v: Visit) => Promise<void>
  onDelete: () => Promise<void>
  onClose: () => void
}

export default function VisitEditor({ visit, isNew, placeName, known, lockedReason, onSave, onDelete, onClose }: Props) {
  const [when, setWhen] = useState(visit.visited_on ? formatWhen(visit, true) : '')
  const [people, setPeople] = useState((visit.people ?? []).join(', '))
  const [others, setOthers] = useState(visit.others ? String(visit.others) : '')
  const [alone, setAlone] = useState(visit.people !== null && !visit.people.length && !visit.others)
  const [note, setNote] = useState(visit.note ?? '')
  const [badDate, setBadDate] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const locked = lockedReason !== null || busy

  const date = parseWhen(when)
  const names = parsePeople(people, known)
  const suggested = known.filter((k) => !names.includes(k)).slice(0, 8)

  async function run(action: () => Promise<void>, failed: string) {
    setBusy(true)
    setError(null)
    try {
      await action()
      onClose()
    } catch {
      setError(failed)
      setBusy(false)
    }
  }

  function save() {
    setBadDate(!date)
    if (!date) return
    const rest = Number(others) || null
    void run(
      () =>
        onSave({
          ...visit,
          ...date,
          people: alone ? [] : names.length || rest ? names : null,
          others: alone ? null : rest,
          note: note.trim() || null,
        }),
      "Couldn't save that visit. Try again.",
    )
  }

  return (
    <Sheet label={isNew ? 'Add a visit' : 'Edit visit'} onClose={onClose}>
      <div className="sheet-head">
        <button type="button" className="btn-link" onClick={onClose}>
          Back
        </button>
        <button type="button" className="btn btn-primary sheet-done" disabled={locked} onClick={save}>
          Save
        </button>
      </div>
      <h2 className="group-title">{placeName}</h2>
      {lockedReason && <p role="status">{lockedReason}</p>}

      <fieldset className="plain" disabled={locked}>
        <label htmlFor="visit-when">When</label>
        <input
          id="visit-when"
          className="field"
          autoComplete="off"
          placeholder="14 Mar 2017, Mar 2017, 2017 or about 1998"
          aria-invalid={badDate && !date}
          aria-describedby="visit-when-hint"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
        />
        <p id="visit-when-hint" className={badDate && !date ? 'error' : 'small muted'} role={badDate && !date ? 'alert' : undefined}>
          {date
            ? date.visited_on
              ? formatWhen(date, true)
              : 'As rough as you like. Leave it blank if you have no idea.'
            : badDate
              ? "Can't read that, or it hasn't happened yet. Try 14 Mar 2017, Mar 2017, 2017 or about 1998."
              : 'Keep going, or try 14 Mar 2017, Mar 2017, 2017 or about 1998.'}
        </p>

        <label htmlFor="visit-people">Who with</label>
        <input
          id="visit-people"
          className="field"
          autoComplete="off"
          autoCapitalize="words"
          placeholder={alone ? 'On my own' : 'Names, with commas between'}
          value={people}
          onChange={(e) => {
            setPeople(e.target.value)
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
              setPeople('')
              setOthers('')
            }}
          >
            On my own
          </button>
          {suggested.map((k) => (
            <button
              key={k}
              type="button"
              className="chip"
              onClick={() => {
                setPeople([...names, k].join(', '))
                setAlone(false)
              }}
            >
              + {k}
            </button>
          ))}
        </div>

        <label htmlFor="visit-others">And how many others?</label>
        <input
          id="visit-others"
          className="field"
          inputMode="numeric"
          placeholder="e.g. 11 (optional)"
          value={others}
          onChange={(e) => {
            setOthers(e.target.value.replace(/\D/g, '').slice(0, 4))
            setAlone(false)
          }}
        />

        <label htmlFor="visit-note">Note</label>
        <textarea id="visit-note" className="field" rows={4} value={note} onChange={(e) => setNote(e.target.value)} />
      </fieldset>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="sheet-foot">
        <button type="button" className="btn btn-primary" disabled={locked} onClick={save}>
          Save
        </button>
        {!isNew &&
          (confirming ? (
            <div className="confirm" role="group" aria-label="Confirm delete">
              <p>Delete this visit?</p>
              <button type="button" className="btn btn-danger" disabled={locked} onClick={() => void run(onDelete, "Couldn't delete that visit. Try again.")}>
                Delete visit
              </button>
              <button type="button" className="btn" onClick={() => setConfirming(false)}>
                Keep it
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-danger" disabled={locked} onClick={() => setConfirming(true)}>
              Delete
            </button>
          ))}
      </div>
    </Sheet>
  )
}
