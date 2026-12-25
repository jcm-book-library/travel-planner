import { useState } from 'react'
import { reverseLookup } from '../../lib/geocode'
import Sheet from '../notes/Sheet'
import { countryText } from '../notes/CountryPicker'
import GlobeMap, { type Look } from './GlobeMap'
import LookButton from './LookButton'
import type { Pin, Point } from './types'

interface Props {
  start: Point | null
  onUse: (pin: Pin) => void
  onRemove?: () => void
  onClose: () => void
}

const NOTHING: never[] = []

/** Full-screen map: tap to drop the pin, tap again to move it. */
export default function PinPicker({ start, onUse, onRemove, onClose }: Props) {
  const [look, setLook] = useState<Look>('plain')
  const [pin, setPin] = useState<Point | null>(start)
  const [country, setCountry] = useState<string | null>(null)
  const [moved, setMoved] = useState(false)
  const [busy, setBusy] = useState(false)

  async function use() {
    if (!pin) return
    if (!moved) {
      onClose()
      return
    }
    setBusy(true)
    const found = await reverseLookup(pin.lat, pin.lng)
    onUse({
      lat: Number(pin.lat.toFixed(5)),
      lng: Number(pin.lng.toFixed(5)),
      label: found?.label ?? '',
      // The look-up knows the coastline better than our simplified shapes.
      country_code: found?.country_code ?? country?.slice(0, 2) ?? null,
    })
  }

  return (
    <Sheet label="Drop a pin" onClose={onClose}>
      <div className="pin-picker">
        <GlobeMap
          look={look}
          been={NOTHING}
          want={NOTHING}
          next={NOTHING}
          unable={NOTHING}
          places={NOTHING}
          notes={NOTHING}
          pin={pin}
          start={start}
          onPin={(p, code) => {
            if (busy) return
            setPin(p)
            setCountry(code)
            setMoved(true)
          }}
        />
        <div className="globe-controls">
          <p className="pin-hint" role="status">
            {!pin
              ? 'Zoom in and tap the map to drop a pin.'
              : country
                ? `Pin in ${countryText(country)}. Tap to move it.`
                : 'Tap the map to move the pin.'}
          </p>
          <div className="globe-row">
            <LookButton look={look} onChange={setLook} />
          </div>
          <button type="button" className="btn btn-primary" disabled={!pin || busy} onClick={() => void use()}>
            {busy ? 'Finding the name…' : 'Use this pin'}
          </button>
          <div className="globe-row">
            <button type="button" className="btn" disabled={busy} onClick={onClose}>
              Cancel
            </button>
            {onRemove && (
              <button type="button" className="btn btn-danger" disabled={busy} onClick={onRemove}>
                Remove pin
              </button>
            )}
          </div>
          <p className="small muted pin-credit">Place names © OpenStreetMap contributors</p>
        </div>
      </div>
    </Sheet>
  )
}
