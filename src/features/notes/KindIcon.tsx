import type { ReactNode } from 'react'
import type { NoteKind } from './types'

export const KIND_LABELS: Record<NoteKind, string> = {
  note: 'Note',
  restaurant: 'Restaurant',
  activity: 'Activity',
  place: 'Place',
  destination: 'Destination',
  link: 'Link',
}

const paths: Record<NoteKind, ReactNode> = {
  note: (
    <>
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M9 12h7M9 16h7" />
    </>
  ),
  restaurant: <path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-2 1-3 4-3 9h3" />,
  activity: <path d="M3 20l6-12 4 7 3-4 5 9z" />,
  place: (
    <>
      <path d="M12 21s-6-6-6-11a6 6 0 0 1 12 0c0 5-6 11-6 11z" />
      <circle cx="12" cy="10" r="2" />
    </>
  ),
  destination: <path d="M5 21V4h12l-3 4 3 4H5" />,
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1" />
      <path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" />
    </>
  ),
}

export default function KindIcon({ kind }: { kind: NoteKind }) {
  return (
    <span className="kind-icon">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {paths[kind] ?? paths.note}
      </svg>
      <span className="sr-only">{KIND_LABELS[kind] ?? kind}</span>
    </span>
  )
}
