import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Map as MapLibreMap, setWorkerUrl, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Note } from '../notes/types'
import { addStickers, PALETTES, type Palette } from './stickers'
import type { LogPlace, Point } from './types'
import { CONTINENTS, countryAt, countryView, loadWorld, type View, type World } from './world'
import './globe.css'

setWorkerUrl(workerUrl)

export type Look = 'plain' | 'satellite'

// EOX: free, no key, credit required. The pictures are non-commercial (CC BY-NC-SA 4.0); the names are OpenStreetMap data.
const EOX = 'https://tiles.maps.eox.at/wmts/1.0.0'
const SATELLITE_TILES = `${EOX}/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg`
const TOWN_NAME_TILES = `${EOX}/overlay_bright_3857/default/g/{z}/{y}/{x}.png`
const SATELLITE_MAX_ZOOM = 14
/** Closer than this pins are icons with names; further out they shrink to dots. */
const ICON_ZOOM = 5
/** Small things that only show once zoomed into the country. */
const CLOSE_ONLY = ['venue', 'restaurant', 'activity']

export interface GlobeHandle {
  showCountry: (code: string) => void
  showWorld: () => void
}

interface Props {
  look: Look
  been: string[]
  want: string[]
  next: string[]
  places: LogPlace[]
  notes: Note[]
  /** When set, a tap drops this pin instead of opening things. */
  pin?: Point | null
  onPin?: (p: Point, country: string | null) => void
  onCountry?: (code: string) => void
  onPlace?: (id: string) => void
  onNote?: (id: string) => void
  /** Start here instead of where the globe was last. */
  start?: Point | null
}

interface Camera {
  center: [number, number]
  zoom: number
}

let lastCamera: Camera | null = null

// On a globe the same zoom looks bigger away from the equator; this takes that out.
const latZoom = (lat: number) => Math.log2(Math.max(0.05, Math.cos((lat * Math.PI) / 180)))
const levelZoom = (map: MapLibreMap) => map.getZoom() - latZoom(map.getCenter().lat)

function mapSize(map: MapLibreMap): number {
  const el = map.getContainer()
  return Math.max(200, Math.min(el.clientWidth, el.clientHeight))
}

/** The zoom where the whole globe just fits. */
const worldLevel = (map: MapLibreMap) => Math.log2((mapSize(map) * 0.86 * Math.PI) / 512)

// `lift` moves the target up, clear of a card at the bottom.
function flyTo(map: MapLibreMap, view: View, lift = false) {
  const fit = Math.log2(((lift ? 0.5 : 0.75) * mapSize(map) * 360) / (512 * view.span))
  const level = Math.min(13, Math.max(worldLevel(map) + 0.6, fit))
  map.flyTo({
    center: [view.lng, view.lat],
    zoom: level + latZoom(view.lat),
    offset: [0, lift ? -map.getContainer().clientHeight * 0.2 : 0],
    duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1200,
  })
}

const points = (rows: { id: string; lat: number | null; lng: number | null; name: string; icon: string; kind?: string }[]) => ({
  type: 'FeatureCollection' as const,
  features: rows
    .filter((r) => r.lat !== null && r.lng !== null)
    .map((r) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [r.lng!, r.lat!] },
      properties: { id: r.id, name: r.name, icon: `sticker-${r.icon}`, kind: r.kind ?? '' },
    })),
})
const placePoints = (places: LogPlace[]) => points(places.map((p) => ({ ...p, icon: p.kind })))
const notePoints = (notes: Note[]) => points(notes.map((n) => ({ ...n, name: n.title, icon: 'note' })))
const pinPoint = (pin: Point | null | undefined) => points(pin ? [{ ...pin, id: 'pin', name: '', icon: '' }] : [])

function makeStyle(world: World, p: Palette, look: Look): StyleSpecification {
  const satellite = look === 'satellite'
  const none = points([])
  const state = ['string', ['feature-state', 'state'], '']
  const byState = (been: unknown, want: unknown, next: unknown, other: unknown) =>
    ['match', state, 'been', been, 'want', want, 'next', next, other] as never
  const pinLayer = (id: string, color: string) => ({
    id,
    type: 'symbol' as const,
    source: id,
    minzoom: ICON_ZOOM,
    layout: {
      'icon-image': ['get', 'icon'] as never,
      'icon-size': ['interpolate', ['linear'], ['zoom'], ICON_ZOOM, 0.6, 7, 0.9] as never,
      'icon-allow-overlap': true,
      'text-field': ['get', 'name'] as never,
      'text-font': ['sans-serif'],
      'text-size': 13,
      'text-anchor': 'top' as const,
      'text-offset': [0, 1.2] as [number, number],
      'text-optional': true,
    },
    paint: { 'text-color': color, 'text-halo-color': p.halo, 'text-halo-width': 1.5 },
  })
  // White with a dark edge, so they show on green, on grey and on the pictures.
  const dotLayer = (id: string, source: string, fill: string, edge: string) => ({
    id,
    type: 'circle' as const,
    source,
    maxzoom: ICON_ZOOM,
    filter: ['!', ['in', ['get', 'kind'], ['literal', CLOSE_ONLY]]] as never,
    paint: {
      'circle-radius': [
        'interpolate', ['linear'], ['zoom'],
        0, ['match', ['get', 'kind'], 'city', 1.6, 1.1],
        ICON_ZOOM, ['match', ['get', 'kind'], 'city', 4.5, 3.5],
      ] as never,
      'circle-color': fill,
      'circle-stroke-color': edge,
      'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 0, 0.6, ICON_ZOOM, 1.5] as never,
    },
  })
  return {
    version: 8,
    projection: { type: 'globe' },
    sources: {
      satellite: { type: 'raster', tiles: [SATELLITE_TILES], tileSize: 256, maxzoom: SATELLITE_MAX_ZOOM },
      towns: { type: 'raster', tiles: [TOWN_NAME_TILES], tileSize: 256, maxzoom: SATELLITE_MAX_ZOOM },
      countries: { type: 'geojson', data: world.shapes, promoteId: 'code', tolerance: 0.2 },
      labels: { type: 'geojson', data: world.labels, promoteId: 'code' },
      places: { type: 'geojson', data: none },
      notes: { type: 'geojson', data: none },
      pin: { type: 'geojson', data: none },
    },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': p.sea } },
      {
        id: 'satellite',
        type: 'raster',
        source: 'satellite',
        layout: { visibility: satellite ? 'visible' : 'none' },
      },
      {
        id: 'countries',
        type: 'fill',
        source: 'countries',
        paint: {
          // Over the pictures, places I haven't been are greyed and the rest tinted.
          'fill-color': byState(p.been, p.want, p.next, satellite ? '#7d848c' : p.land),
          'fill-opacity': satellite ? byState(0.55, 0.55, 0.6, 0.7) : 1,
          'fill-antialias': !satellite,
        },
      },
      {
        id: 'borders',
        type: 'line',
        source: 'countries',
        paint: {
          'line-color': satellite ? '#ffffff' : p.border,
          'line-opacity': satellite ? 0.45 : 1,
          'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.4, 6, 1.2],
        },
      },
      {
        // Tiny countries are too small to see from far out, so they get a dot.
        id: 'dots',
        type: 'circle',
        source: 'labels',
        maxzoom: 5,
        filter: ['get', 'tiny'],
        paint: {
          'circle-radius': 3.5,
          'circle-color': byState(p.been, p.want, p.next, p.land),
          'circle-stroke-color': '#0b0f14',
          'circle-stroke-width': 1.5,
          'circle-opacity': byState(1, 1, 1, 0),
          'circle-stroke-opacity': byState(1, 1, 1, 0),
        },
      },
      {
        // Roads and town names over the pictures, once close enough to read them.
        id: 'towns',
        type: 'raster',
        source: 'towns',
        minzoom: 5,
        layout: { visibility: satellite ? 'visible' : 'none' },
      },
      {
        id: 'names',
        type: 'symbol',
        source: 'labels',
        minzoom: 2.2,
        maxzoom: satellite ? 5 : 24,
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['sans-serif'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 2, 11, 6, 16],
          'text-max-width': 7,
        },
        paint: {
          'text-color': satellite ? '#ffffff' : p.ink,
          'text-halo-color': satellite ? '#05070a' : p.halo,
          'text-halo-width': 1.3,
        },
      },
      {
        // Been, and going back: stays green with a purple dot.
        id: 'again',
        type: 'circle',
        source: 'labels',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 4, 5, 7],
          // On the country from far out; clear of its name once names show.
          'circle-translate': ['interpolate', ['linear'], ['zoom'], 2.2, ['literal', [0, 0]], 4, ['literal', [0, -16]]],
          'circle-color': p.next,
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 1.5,
          'circle-opacity': ['case', ['boolean', ['feature-state', 'again'], false], 1, 0],
          'circle-stroke-opacity': ['case', ['boolean', ['feature-state', 'again'], false], 1, 0],
        },
      },
      dotLayer('note-dots', 'notes', p.surface, p.want),
      dotLayer('place-dots', 'places', '#ffffff', '#0b1a11'),
      pinLayer('notes', p.ink),
      pinLayer('places', p.ink),
      {
        id: 'pin',
        type: 'circle',
        source: 'pin',
        paint: { 'circle-radius': 9, 'circle-color': '#e5484d', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 3 },
      },
    ],
  }
}

function useScheme(): 'dark' | 'light' {
  const query = '(prefers-color-scheme: light)'
  const [light, setLight] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const on = () => setLight(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return light ? 'light' : 'dark'
}

const GlobeMap = forwardRef<GlobeHandle, Props>(function GlobeMap(props, ref) {
  const box = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  latest.current = props
  const mapRef = useRef<MapLibreMap | null>(null)
  const [world, setWorld] = useState<World | null>(null)
  // The map whose style and stickers are in place, ready for data.
  const [ready, setReady] = useState<MapLibreMap | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [tilesFailed, setTilesFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const scheme = useScheme()
  const { look, been, want, next, places, notes, pin } = props

  useEffect(() => {
    let active = true
    setProblem(null)
    loadWorld().then(
      (w) => active && setWorld(w),
      () => active && setProblem("Couldn't load the map."),
    )
    return () => {
      active = false
    }
  }, [attempt])

  useEffect(() => {
    if (!box.current || !world) return
    const { start, onPin } = latest.current
    let map: MapLibreMap
    try {
      map = new MapLibreMap({
        container: box.current,
        style: makeStyle(world, PALETTES[scheme], latest.current.look),
        center: lastCamera?.center ?? [134, -20],
        zoom: lastCamera?.zoom ?? 0,
        minZoom: -1,
        maxZoom: 15,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
      })
    } catch {
      setProblem("This device can't show the globe. Your lists still work.")
      return
    }
    map.touchZoomRotate.disableRotation()
    mapRef.current = map
    if (!lastCamera) map.jumpTo({ zoom: worldLevel(map) + latZoom(-20) })
    if (start) map.jumpTo({ center: [start.lng, start.lat], zoom: Math.max(map.getZoom(), 7) })

    let gone = false
    // 'style.load' rather than 'load': 'load' also waits for satellite tiles, which may never come.
    map.once('style.load', async () => {
      await addStickers(map, PALETTES[scheme]).catch(() => {})
      if (!gone) setReady(map)
    })
    map.on('error', (e) => {
      if ((e as { sourceId?: string }).sourceId === 'satellite') setTilesFailed(true)
    })
    map.on('moveend', () => {
      if (!onPin) lastCamera = { center: map.getCenter().toArray(), zoom: map.getZoom() }
    })

    map.on('click', (e) => {
      const now = latest.current
      const { lng, lat } = e.lngLat.wrap()
      if (now.onPin) {
        now.onPin({ lng, lat }, countryAt(world, lng, lat))
        return
      }
      const at = countryAt(world, lng, lat)
      if (levelZoom(map) < worldLevel(map) + 0.45) {
        const near = at ? world.shapes.features.find((f) => f.properties.code === at) : null
        const view = near && CONTINENTS[near.properties.continent]
        if (view) flyTo(map, view)
        return
      }
      const around = (r: number): [[number, number], [number, number]] => [
        [e.point.x - r, e.point.y - r],
        [e.point.x + r, e.point.y + r],
      ]
      // Dots need a closer tap, so a country full of them can still be opened.
      const hit =
        map.queryRenderedFeatures(around(14), { layers: ['places', 'notes'] })[0] ??
        map.queryRenderedFeatures(around(6), { layers: ['place-dots', 'note-dots'] })[0]
      if (hit) {
        const open = hit.source === 'places' ? now.onPlace : now.onNote
        open?.(String(hit.properties.id))
        return
      }
      // A finger is wider than an island: at sea, take the nearest thing within reach.
      const code = at ?? map.queryRenderedFeatures(around(12), { layers: ['countries'] })[0]?.properties.code
      if (code) now.onCountry?.(String(code))
    })

    return () => {
      gone = true
      setReady(null)
      mapRef.current = null
      map.remove()
    }
  }, [world, scheme])

  // Looks share one style: swap the paint, keep the camera.
  useEffect(() => {
    if (!ready || !world) return
    setTilesFailed(false)
    const style = makeStyle(world, PALETTES[scheme], look)
    ready.setLayerZoomRange('names', 2.2, look === 'satellite' ? 5 : 24)
    for (const layer of style.layers) {
      if (layer.type === 'raster') ready.setLayoutProperty(layer.id, 'visibility', look === 'satellite' ? 'visible' : 'none')
      else if (['countries', 'borders', 'names'].includes(layer.id)) {
        for (const [k, v] of Object.entries(layer.paint ?? {})) ready.setPaintProperty(layer.id, k as never, v as never)
      }
    }
  }, [ready, world, look, scheme])

  useEffect(() => {
    if (!ready) return
    for (const source of ['countries', 'labels']) {
      ready.removeFeatureState({ source })
      const set = (ids: string[], value: object) => ids.forEach((id) => ready.setFeatureState({ source, id }, value))
      set(want, { state: 'want' })
      set(next, { state: 'next' })
      set(been, { state: 'been' })
      set(
        next.filter((c) => been.includes(c)),
        { again: true },
      )
    }
  }, [ready, been, want, next])

  useEffect(() => {
    ready?.getSource<GeoJSONSource>('places')?.setData(placePoints(places))
  }, [ready, places])
  useEffect(() => {
    ready?.getSource<GeoJSONSource>('notes')?.setData(notePoints(notes))
  }, [ready, notes])
  useEffect(() => {
    ready?.getSource<GeoJSONSource>('pin')?.setData(pinPoint(pin))
  }, [ready, pin])

  useImperativeHandle(
    ref,
    () => ({
      showCountry: (code) => {
        const view = world && countryView(world, code)
        if (view && mapRef.current) flyTo(mapRef.current, view, true)
      },
      showWorld: () => {
        const map = mapRef.current
        if (!map) return
        const { lat } = map.getCenter()
        const flat = Math.max(-35, Math.min(35, lat))
        map.easeTo({ center: [map.getCenter().lng, flat], zoom: worldLevel(map) + latZoom(flat), duration: 900 })
      },
    }),
    [world],
  )

  return (
    <div className="globe-map" data-ready={ready ? 'yes' : 'no'}>
      <div ref={box} className="globe-canvas" />
      {problem ? (
        <p className="globe-message" role="alert">
          {problem}{' '}
          {!world && (
            <button type="button" className="btn-link" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </button>
          )}
        </p>
      ) : (
        !ready && <p className="globe-message muted">Loading the globe…</p>
      )}
      {look === 'satellite' && (
        <p className="globe-credit">
          {tilesFailed && <strong>Some satellite pictures didn't load. </strong>}
          <a href="https://cloudless.eox.at" target="_blank" rel="noreferrer">
            EOxCloudless
          </a>{' '}
          by EOX (contains modified Copernicus Sentinel data 2025),{' '}
          <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="license noreferrer">
            CC BY-NC-SA 4.0
          </a>
          . Names ©{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            OpenStreetMap
          </a>{' '}
          contributors, EOX and MapServer
        </p>
      )}
    </div>
  )
})

export default GlobeMap
