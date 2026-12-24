import type { Note } from './types'

// The last list, kept so coming back to the tab is instant. Without a database it is the only copy.
let cache: { userId: string; notes: Note[] } | null = null

export function cachedNotes(userId: string | null): Note[] {
  return cache && (!userId || cache.userId === userId) ? cache.notes : []
}

export function cacheNotes(userId: string, notes: Note[]): void {
  cache = { userId, notes }
}
