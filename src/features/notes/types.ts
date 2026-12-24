// Shape of a row in `ideas` (travel-app 0001_core.sql + supabase/planner/P002_notes.sql).

export const NOTE_KINDS = ['note', 'restaurant', 'activity', 'place', 'destination', 'link'] as const
export type NoteKind = (typeof NOTE_KINDS)[number]

export const NOTE_STATUSES = ['inbox', 'keep', 'done', 'dropped'] as const
export type NoteStatus = (typeof NOTE_STATUSES)[number]

export interface Note {
  id: string
  owner_id: string
  shared_trip_id: string | null
  title: string
  kind: NoteKind
  notes: string | null
  url: string | null
  tags: string[]
  lat: number | null
  lng: number | null
  country_code: string | null
  place_label: string | null
  status: NoteStatus
  starred: boolean
  created_at: string
  updated_at: string
  deleted_at: string | null
}

// What quick add saves. The id and time are made on the phone so a note added
// offline keeps both, and sending it twice can't make a duplicate.
export interface NewNote {
  id: string
  title: string
  kind: NoteKind
  url: string | null
  created_at: string
}

export type NotePatch = Partial<
  Pick<Note, 'title' | 'kind' | 'notes' | 'url' | 'tags' | 'lat' | 'lng' | 'country_code' | 'place_label' | 'status' | 'starred'>
>
