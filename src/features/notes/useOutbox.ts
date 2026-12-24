import { useEffect, useRef, useState } from 'react'
import { isConfigured } from '../../lib/supabase'
import { insertNote } from './notesApi'
import { flushOutbox, readOutbox } from './outbox'
import type { NewNote } from './types'

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    update()
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

// Notes still waiting to be sent. Sends them on page load and when the connection
// comes back, then calls onSent so the list can be reloaded.
export function useOutbox(ready: boolean, onSent: () => void): NewNote[] {
  const [waiting, setWaiting] = useState<NewNote[]>(readOutbox)
  const sentRef = useRef(onSent)

  useEffect(() => {
    sentRef.current = onSent
  })

  useEffect(() => {
    const update = () => setWaiting(readOutbox())
    window.addEventListener('tp-outbox', update)
    window.addEventListener('online', update)
    window.addEventListener('storage', update)
    update()
    return () => {
      window.removeEventListener('tp-outbox', update)
      window.removeEventListener('online', update)
      window.removeEventListener('storage', update)
    }
  }, [])

  useEffect(() => {
    // Without a database there is nowhere to send them: they stay queued.
    if (!ready || !isConfigured) return
    const flush = () => {
      if (!navigator.onLine || !readOutbox().length) return
      void flushOutbox(insertNote).then(({ sent }) => {
        if (sent) sentRef.current()
      })
    }
    window.addEventListener('online', flush)
    flush()
    return () => window.removeEventListener('online', flush)
  }, [ready])

  return waiting
}
