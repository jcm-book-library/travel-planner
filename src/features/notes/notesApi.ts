import { supabase } from '../../lib/supabase'
import { addToOutbox } from './outbox'
import type { NewNote, Note, NotePatch } from './types'

type DbError = { message?: string; code?: string } | null

function client() {
  if (!supabase) throw new Error('Not connected to the database yet.')
  return supabase
}

// A Postgres or PostgREST error has a code; a dropped connection doesn't.
export function isNetworkError(err: DbError): boolean {
  if (!err) return false
  return !err.code || /failed to fetch|network|load failed/i.test(err.message ?? '')
}

export function isDuplicate(err: DbError): boolean {
  return err?.code === '23505'
}

// Only my own notes: RLS also lets trip members read notes shared to their trip.
export async function listMyNotes(userId: string): Promise<Note[]> {
  const { data, error } = await client()
    .from('ideas')
    .select('*')
    .eq('owner_id', userId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Note[]
}

export async function insertNote(n: NewNote): Promise<DbError> {
  const { error } = await client().from('ideas').insert(n)
  return error
}

// Save a quick-add note, or queue it when there's no connection.
// Returns 'saved' or 'queued'; throws on a real database error.
export async function saveNote(n: NewNote): Promise<'saved' | 'queued'> {
  if (!navigator.onLine || !supabase) {
    addToOutbox(n)
    return 'queued'
  }
  let error: DbError
  try {
    error = await insertNote(n)
  } catch {
    error = { message: 'network' }
  }
  if (!error || isDuplicate(error)) return 'saved'
  if (isNetworkError(error)) {
    addToOutbox(n)
    return 'queued'
  }
  throw error
}

export async function updateNote(id: string, patch: NotePatch): Promise<Note> {
  const { data, error } = await client().from('ideas').update(patch).eq('id', id).select().single()
  if (error) throw error
  return data as Note
}

// Soft delete, so the row can still be restored from the database if needed.
export async function deleteNote(id: string): Promise<void> {
  const { error } = await client().from('ideas').update({ deleted_at: new Date().toISOString() }).eq('id', id)
  if (error) throw error
}
