import type { NewNote } from './types'

// Notes added offline wait here until there's a connection.
const KEY = 'tp_outbox'

type SendResult = { message?: string; code?: string } | null

export function readOutbox(): NewNote[] {
  try {
    const raw = localStorage.getItem(KEY)
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function writeOutbox(list: NewNote[]): void {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list))
    else localStorage.removeItem(KEY)
  } catch {
    // Storage full or blocked: nothing more we can do on this phone.
  }
  window.dispatchEvent(new Event('tp-outbox'))
}

export function addToOutbox(n: NewNote): void {
  const list = readOutbox()
  if (!list.some((x) => x.id === n.id)) writeOutbox([...list, n])
}

let running: Promise<{ sent: number; remaining: number }> | null = null

// Send waiting notes in order. A note the database already has ("duplicate key")
// counts as sent. Stops at the first network failure and keeps the rest.
export function flushOutbox(send: (n: NewNote) => Promise<SendResult>): Promise<{ sent: number; remaining: number }> {
  if (running) return running
  running = (async () => {
    let sent = 0
    try {
      for (const n of readOutbox()) {
        let err: SendResult
        try {
          err = await send(n)
        } catch {
          err = { message: 'network' }
        }
        if (err && err.code !== '23505') break
        writeOutbox(readOutbox().filter((x) => x.id !== n.id))
        sent++
      }
    } finally {
      running = null
    }
    return { sent, remaining: readOutbox().length }
  })()
  return running
}
