import type { NewNote, NoteKind } from './types'

const URL_RE = /^(https?:\/\/|www\.)\S+$/i

// Quick add: a pasted web address becomes a link note; anything else keeps the chosen kind.
export function parseQuickAdd(text: string, kind: NoteKind = 'note'): { title: string; kind: NoteKind; url: string | null } {
  const t = text.trim()
  if (URL_RE.test(t)) {
    const url = /^https?:\/\//i.test(t) ? t : `https://${t}`
    const title = url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '')
    return { title: title.length > 120 ? `${title.slice(0, 117)}...` : title, kind: 'link', url }
  }
  return { title: t, kind, url: null }
}

export function makeNote(text: string, kind: NoteKind = 'note', now: Date = new Date()): NewNote {
  return { id: crypto.randomUUID(), created_at: now.toISOString(), ...parseQuickAdd(text, kind) }
}

// "food, #rainy day, Food" -> ['food', 'rainy day']
export function parseTags(input: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of input.split(',')) {
    const tag = raw.trim().replace(/^#+/, '').trim()
    const key = tag.toLowerCase()
    if (tag && !seen.has(key)) {
      seen.add(key)
      out.push(tag)
    }
  }
  return out
}
