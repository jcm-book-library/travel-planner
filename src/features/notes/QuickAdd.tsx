import { forwardRef, useRef, useState, type FormEvent } from 'react'
import { KIND_LABELS } from './KindIcon'
import type { NoteKind } from './types'

const QUICK_KINDS: NoteKind[] = ['note', 'restaurant', 'activity', 'place', 'link']

interface Props {
  error: string | null
  // Resolves false if the note couldn't be saved, so the text can be put back.
  onAdd: (text: string, kind: NoteKind) => Promise<boolean>
}

const QuickAdd = forwardRef<HTMLDivElement, Props>(function QuickAdd({ error, onAdd }, ref) {
  const [text, setText] = useState('')
  const [kind, setKind] = useState<NoteKind>('note')
  const input = useRef<HTMLInputElement>(null)

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const value = text.trim()
    input.current?.focus()
    if (!value) return
    setText('')
    setKind('note')
    void onAdd(value, kind).then((ok) => {
      if (ok) return
      setText((now) => now || value)
      setKind(kind)
    })
  }

  return (
    <div className="quick-add" ref={ref}>
      <div className="quick-add-inner">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <form onSubmit={onSubmit}>
          <input
            ref={input}
            className="field"
            type="text"
            aria-label="Add a note"
            placeholder="Add a note…"
            enterKeyHint="done"
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" aria-label="Add note">
            +
          </button>
        </form>
        <div className="chips" role="group" aria-label="Kind of the next note">
          {QUICK_KINDS.map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>
              {KIND_LABELS[k]}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
})

export default QuickAdd
