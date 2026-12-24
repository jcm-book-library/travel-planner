import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'

interface Props {
  label: string
  /** A panel on the right that leaves the page showing, instead of the full screen. */
  side?: boolean
  onClose: () => void
  children: ReactNode
}

// Dialog: takes focus, keeps Tab inside, Escape closes.
export default function Sheet({ label, side = false, onClose, children }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // A child (e.g. a search field) may already have taken focus.
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus()
    return () => {
      document.body.style.overflow = overflow
      before?.focus()
    }
  }, [])

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab' || !ref.current) return
    const items = ref.current.querySelectorAll<HTMLElement>(
      'a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled)',
    )
    if (!items.length) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const sheet = (
    <div className={side ? 'sheet sheet-side' : 'sheet'} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref} onKeyDown={onKeyDown}>
      <div className="sheet-body">{children}</div>
    </div>
  )
  if (!side) return sheet
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      {sheet}
    </>
  )
}
