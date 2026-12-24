import { countryText } from './CountryPicker'
import KindIcon from './KindIcon'
import type { Note } from './types'

interface Props {
  note: Note
  starDisabled: boolean
  onOpen: () => void
  onStar: () => void
}

export default function NoteRow({ note, starDisabled, onOpen, onStar }: Props) {
  const details = [note.place_label, note.country_code && countryText(note.country_code), ...note.tags.map((t) => `#${t}`)]
    .filter(Boolean)
    .join(' · ')
  return (
    <li className="note-row">
      <button type="button" className="note-open" onClick={onOpen}>
        <KindIcon kind={note.kind} />
        <span className="note-text">
          <span className="note-title">{note.title}</span>
          {details && <span className="note-details muted small">{details}</span>}
        </span>
      </button>
      <button
        type="button"
        className="note-star"
        aria-label={`Star ${note.title}`}
        aria-pressed={note.starred}
        disabled={starDisabled}
        onClick={onStar}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z" />
        </svg>
      </button>
    </li>
  )
}
