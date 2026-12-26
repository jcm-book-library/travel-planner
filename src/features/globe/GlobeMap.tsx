import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Map as MapLibreMap, MercatorCoordinate, setWorkerUrl, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { UK_NATIONS } from '../../lib/countries'
import type { Note } from '../notes/types'
import { flatWorld, fromFlat, toFlat } from './flat'
import { boxAround, routeLines, type Route } from '../trips/logic'
import type { Layer } from './LayerDots'
import { addStickers, PALETTES, type Palette } from './stickers'
import type { LogPlace, Point, Site } from './types'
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
  showPoint: (p: Point) => void
  showRoutes: () => void
}

interface Props {
  look: Look
  /** The flat map instead of the globe. Plain look only. */
  flat?: boolean
  /** Light up only these countries. */
  layer?: Layer | null
  /** The country being looked at: outlined, with everywhere else dimmed. */
  focus?: string | null
  been: string[]
  want: string[]
  next: string[]
  unable: string[]
  places: LogPlace[]
  notes: Note[]
  sites?: Site[]
  /** Ids of the sites I've seen, and the ones I want to. */
  seen?: ReadonlySet<string>
  wanted?: ReadonlySet<string>
  /** Trips to draw, shown when their dot is picked. */
  routes?: Route[]
  /** The names along the way, on a trip's own map. */
  stops?: Stop[]
  /** The trips under a tap. */
  onRoutes?: (ids: string[]) => void
  /** A map of its own: it frames these, and doesn't move the main globe. */
  only?: Point[]
  /** When set, a tap drops this pin instead of opening things. */
  pin?: Point | null
  onPin?: (p: Point, country: string | null) => void
  onCountry?: (code: string) => void
  onPlace?: (id: string) => void
  onNote?: (id: string) => void
  /** The sites under a tap: more than one when they're too close together to tell apart. */
  onSites?: (ids: string[]) => void
  /** Start here instead of where the globe was last. */
  start?: Point | null
}

export interface Stop extends Point {
  id: string
  label: string
}

interface Camera {
  center: [number, number]
  /** Zoom with the globe's latitude effect taken out, so both views can share it. */
  level: number
}

let lastCamera: Camera | null = null

// On a globe the same zoom looks bigger away from the equator; this takes that out.
const latZoom = (lat: number) => Math.log2(Math.max(0.05, Math.cos((lat * Math.PI) / 180)))
const isFlat = (map: MapLibreMap) => map.getProjection()?.type !== 'globe'
const levelZoom = (map: MapLibreMap) => map.getZoom() - (isFlat(map) ? 0 : latZoom(map.getCenter().lat))
/** Real longitude and latitude to the map's own, and the zoom that goes with a level there. */
const spot = (flat: boolean, lng: number, lat: number, level: number) => ({
  center: flat ? toFlat(lng, lat) : ([lng, lat] as [number, number]),
  zoom: flat ? level : level + latZoom(lat),
})

function mapSize(map: MapLibreMap): number {
  const el = map.getContainer()
  return Math.max(200, Math.min(el.clientWidth, el.clientHeight))
}

/** The zoom where the whole globe just fits; for the flat map, where it fills the screen's longer side. */
function worldLevel(map: MapLibreMap, flat = isFlat(map)): number {
  const el = map.getContainer()
  return Math.log2((flat ? Math.max(el.clientWidth, el.clientHeight) : mapSize(map) * 0.86 * Math.PI) / 512)
}

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** The part of the map nothing covers: between the heading and the card on a phone, all of it when the card has a corner. */
function clearSpace(map: MapLibreMap) {
  const el = map.getContainer()
  const box = el.getBoundingClientRect()
  const page = el.closest('.globe-page')
  let [top, bottom] = [0, box.height]
  if (page && box.width < 1000) {
    const above = page.querySelector('.view-switch')?.getBoundingClientRect().bottom ?? box.top
    const below = page.querySelector('.country-card')?.getBoundingClientRect().top ?? box.bottom
    if (below - above > 120) [top, bottom] = [above - box.top, below - box.top]
  }
  return { width: box.width, height: bottom - top, up: box.height / 2 - (top + bottom) / 2 }
}

function flyTo(map: MapLibreMap, view: View) {
  const fit = Math.log2((0.75 * mapSize(map) * 360) / (512 * view.span))
  const level = Math.min(13, Math.max(worldLevel(map) + 0.6, fit))
  map.flyTo({ ...spot(isFlat(map), view.lng, view.lat, level), duration: calm() ? 0 : 1200 })
}

/** Where a box of longitudes and latitudes lands on the flat map, which bends it: its middle, and its size with the world as 1. */
function flatBox([w, s, e, n]: [number, number, number, number]) {
  const xs: number[] = []
  const ys: number[] = []
  for (let i = 0; i <= 4; i++) {
    for (let j = 0; j <= 4; j++) {
      const at = MercatorCoordinate.fromLngLat(toFlat(w + ((e - w) * i) / 4, s + ((n - s) * j) / 4))
      xs.push(at.x)
      ys.push(at.y)
    }
  }
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  return { center: new MercatorCoordinate((x0 + x1) / 2, (y0 + y1) / 2).toLngLat(), width: x1 - x0, height: y1 - y0 }
}

/** Puts something in the middle of the clear space, as big as fits. */
function frame(map: MapLibreMap, view: View, duration = calm() ? 0 : 1200, roomy = false) {
  const clear = clearSpace(map)
  const share = roomy ? 0.6 : clear.width < 1000 ? 0.8 : 0.66 // room for names, or for the card in the corner
  const { lng, lat, span } = view
  const move = { offset: [0, -clear.up] as [number, number], duration }
  if (isFlat(map)) {
    const box = flatBox(view.bounds ?? [lng - span / 2, Math.max(-89, lat - span / 2), lng + span / 2, Math.min(89, lat + span / 2)])
    const zoom = Math.log2((share * Math.min(clear.width / box.width, clear.height / box.height)) / 512)
    map.flyTo({ center: box.center, zoom: Math.min(13, zoom), ...move })
    return
  }
  const [w, h] = view.size ?? [span, span]
  const fit = Math.log2((share * Math.min(clear.width / w, clear.height / h) * 360) / 512)
  const level = Math.min(13, Math.max(worldLevel(map) + 0.2, fit))
  // Moved up the screen, it's no longer the middle of the globe, and the middle's latitude sets the scale.
  const radius = (512 * 2 ** level) / (2 * Math.PI)
  const middle = lat - (Math.asin(Math.max(-0.9, Math.min(0.9, clear.up / radius))) * 180) / Math.PI
  map.flyTo({ center: [lng, lat], zoom: level + latZoom(Math.max(-85, middle)), ...move })
}

const points = (rows: { id: string; lat: number | null; lng: number | null; name: string; icon: string; kind?: string; codes?: string }[], flat = false) => ({
  type: 'FeatureCollection' as const,
  features: rows
    .filter((r) => r.lat !== null && r.lng !== null)
    .map((r) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: flat ? toFlat(r.lng!, r.lat!) : [r.lng!, r.lat!] },
      properties: { id: r.id, name: r.name, icon: `sticker-${r.icon}`, kind: r.kind ?? '', codes: r.codes ?? '' },
    })),
})
const placePoints = (places: LogPlace[], flat: boolean) => points(places.map((p) => ({ ...p, icon: p.kind })), flat)
const notePoints = (notes: Note[], flat: boolean) =>
  points(notes.map((n) => ({ ...n, name: n.title, icon: 'note' })), flat)
const NO_ROUTES: Route[] = []
const NO_STOPS: Stop[] = []
const routeShapes = (routes: Route[], flat: boolean) => ({
  type: 'FeatureCollection' as const,
  features: routes.map((r) => ({
    type: 'Feature' as const,
    geometry: { type: 'MultiLineString' as const, coordinates: routeLines(r.points).map((l) => (flat ? l.map(([lng, lat]) => toFlat(lng, lat)) : l)) },
    properties: { id: r.id },
  })),
})
const NONE: ReadonlySet<string> = new Set()
const NO_SITES: Site[] = []
const sitePoints = (sites: Site[], seen: ReadonlySet<string>, wanted: ReadonlySet<string>, flat: boolean) =>
  points(sites.map((s) => ({ ...s, icon: '', codes: `|${s.extra.countries.join('|')}|`, kind: seen.has(s.id) ? 'seen' : wanted.has(s.id) ? 'wanted' : 'other' })), flat)
const pinPoint = (pin: Point | null | undefined, flat: boolean) =>
  points(pin ? [{ ...pin, id: 'pin', name: '', icon: '' }] : [], flat)

/** A view of some routes, with the way between their stops. */
function viewAround(...routes: Point[][]): View {
  const [w, s, e, n] = boxAround(routes.flatMap((at) => [...at.map((p): [number, number] => [p.lng, p.lat]), ...routeLines(at).flat()]))
  const lat = (s + n) / 2
  // Two stops in one town still need some room around them.
  const size: [number, number] = [Math.max(0.4, (e - w) * Math.cos((lat * Math.PI) / 180)), Math.max(0.4, n - s)]
  return { lng: (w + e) / 2, lat, span: Math.max(...size), size, bounds: e - w < 0.4 || n - s < 0.4 || e > 180 ? undefined : [w, s, e, n] }
}

/** `share` of colour a over colour b. */
function mix(a: string, b: string, share: number): string {
  const part = (c: string, i: number) => parseInt(c.slice(i, i + 2), 16)
  return `#${[1, 3, 5].map((i) => Math.round(part(a, i) * share + part(b, i) * (1 - share)).toString(16).padStart(2, '0')).join('')}`
}

/** Hidden sites are left out altogether, so they can't be tapped. */
const siteFilter = (layer: Layer | null, sitesHere: unknown) =>
  (layer === 'unesco' ? ['has', 'id'] : ['any', ['!=', ['get', 'kind'], 'other'], sitesHere]) as never

function makeStyle(world: World, p: Palette, look: Look, flat: boolean, layer: Layer | null, focus: string | null = null): StyleSpecification {
  const satellite = look === 'satellite'
  const none = points([])
  const flag = (name: string) => ['boolean', ['feature-state', name], false]
  const byState = (been: unknown, want: unknown, next: unknown, other: unknown) =>
    ['match', ['string', ['feature-state', 'state'], ''], 'been', been, 'want', want, 'next', next, other]
  // With one layer picked, its countries keep their colour and the rest fade.
  const land = satellite ? '#7d848c' : p.land
  const shade = (key: Layer, colour: string) => (!layer || layer === key ? colour : mix(colour, land, 0.22))
  let colours: unknown = byState(shade('been', p.been), shade('want', p.want), shade('next', p.next), land)
  if (layer === 'next') colours = ['case', flag('again'), p.next, colours]
  if (layer === 'unable') colours = ['case', flag('unable'), p.unable, colours]
  const countryColours = colours as never
  const drawn = flat ? flatWorld(world) : { shapes: world.shapes, labels: world.labels, sea: none }
  // The UK is drawn as its four countries.
  const focused = focus === 'GB' ? UK_NATIONS.map(([c]) => c) : [focus ?? '-']
  const inFocus = ['in', ['get', 'code'], ['literal', focused]] as never
  const sea = focus ? mix(p.sea, p.space, 0.5) : p.sea
  const focusColour = ['case', flag('unable'), p.unable, satellite ? '#ffffff' : p.ink] as never
  const byZoom = (far: number, close: number) => ['interpolate', ['linear'], ['zoom'], 1, far, 5, close] as never
  const fadePlaces = layer && layer !== 'been' && layer !== 'trips' ? 0.25 : 1
  const siteState = (seen: unknown, wanted: unknown, other: unknown) => ['match', ['get', 'kind'], 'seen', seen, 'wanted', wanted, other]
  // Sites I haven't been to only show when their dot is picked, or in the country being looked at.
  const sitesHere = ['any', ...focused.map((c) => ['in', `|${c}|`, ['get', 'codes']])]
  const siteShown = ['case', sitesHere, 1, layer === 'unesco' ? siteState(1, 1, 0.8) : layer ? 0.25 : 1] as never
  // Routes only show with their dot picked: all of them at once would be a tangle.
  const routeShown = { visibility: (layer === 'trips' ? 'visible' : 'none') as 'visible' | 'none' }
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
      'circle-opacity': fadePlaces,
      'circle-stroke-opacity': fadePlaces,
      'circle-stroke-color': edge,
      'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 0, 0.6, ICON_ZOOM, 1.5] as never,
    },
  })
  return {
    version: 8,
    projection: { type: flat ? 'mercator' : 'globe' },
    sources: {
      satellite: { type: 'raster', tiles: [SATELLITE_TILES], tileSize: 256, maxzoom: SATELLITE_MAX_ZOOM },
      towns: { type: 'raster', tiles: [TOWN_NAME_TILES], tileSize: 256, maxzoom: SATELLITE_MAX_ZOOM },
      countries: { type: 'geojson', data: drawn.shapes, promoteId: 'code', tolerance: 0.2 },
      labels: { type: 'geojson', data: drawn.labels, promoteId: 'code' },
      sea: { type: 'geojson', data: drawn.sea },
      places: { type: 'geojson', data: none },
      notes: { type: 'geojson', data: none },
      sites: { type: 'geojson', data: none },
      routes: { type: 'geojson', data: none },
      stops: { type: 'geojson', data: none },
      pin: { type: 'geojson', data: none },
    },
    layers: [
      { id: 'back', type: 'background', paint: { 'background-color': flat ? p.space : sea } },
      { id: 'sea', type: 'fill', source: 'sea', paint: { 'fill-color': sea } },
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
          'fill-color': countryColours,
          'fill-opacity': satellite ? (byState(0.55, 0.55, 0.6, 0.7) as never) : 1,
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
        id: 'unable',
        type: 'line',
        source: 'countries',
        layout: { 'line-join': 'round' },
        paint: {
          'line-color': p.unable,
          'line-width': ['interpolate', ['linear'], ['zoom'], 0, 1.2, 6, 3],
          'line-opacity': ['case', flag('unable'), !layer || layer === 'unable' ? 1 : 0.3, 0] as never,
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
          'circle-color': countryColours,
          'circle-stroke-color': ['case', flag('unable'), p.unable, '#0b0f14'] as never,
          'circle-stroke-width': 1.5,
          'circle-opacity': ['case', flag('unable'), 1, byState(1, 1, 1, 0)] as never,
          'circle-stroke-opacity': ['case', flag('unable'), 1, byState(1, 1, 1, 0)] as never,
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
          'text-opacity': focus ? (['case', inFocus, 1, 0.45] as never) : 1,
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
          'circle-opacity': ['case', flag('again'), !layer || layer === 'next' ? 1 : 0, 0] as never,
          'circle-stroke-opacity': ['case', flag('again'), !layer || layer === 'next' ? 1 : 0, 0] as never,
        },
      },
      {
        // A dark edge keeps the yellow readable on green, on white and on the pictures.
        id: 'route-edge',
        type: 'line',
        source: 'routes',
        layout: { ...routeShown, 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#2b1f00', 'line-width': byZoom(2.6, 5.5), 'line-opacity': 0.8 },
      },
      {
        id: 'routes',
        type: 'line',
        source: 'routes',
        layout: { ...routeShown, 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': p.trips, 'line-width': byZoom(1.4, 3) },
      },
      dotLayer('note-dots', 'notes', p.surface, p.want),
      dotLayer('place-dots', 'places', '#ffffff', '#0b1a11'),
      pinLayer('notes', p.ink),
      pinLayer('places', p.ink),
      {
        // World Heritage sites sit on top: filled when seen, a blue ring when wanted, an empty ring otherwise.
        id: 'site-dots',
        type: 'circle',
        source: 'sites',
        filter: siteFilter(layer, sitesHere),
        layout: { 'circle-sort-key': siteState(3, 2, 1) as never },
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, siteState(2.2, 2, 1.1), ICON_ZOOM, siteState(6, 5.5, 4.5), 9, 9] as never,
          'circle-color': siteState(p.unesco, p.surface, p.surface) as never,
          'circle-opacity': siteShown,
          'circle-stroke-opacity': siteShown,
          'circle-stroke-color': siteState('#0b0f14', p.want, p.unesco) as never,
          'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 0, 0.6, ICON_ZOOM, 2] as never,
        },
      },
      {
        id: 'site-names',
        type: 'symbol',
        source: 'sites',
        minzoom: ICON_ZOOM + 1,
        filter: siteFilter(layer, sitesHere),
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['sans-serif'],
          'text-size': 13,
          'text-max-width': 11,
          'text-anchor': 'top',
          'text-offset': [0, 0.9],
        },
        paint: {
          'text-color': satellite ? '#ffffff' : p.ink,
          'text-halo-color': satellite ? '#05070a' : p.halo,
          'text-halo-width': 1.5,
          'text-opacity': siteShown,
        },
      },
      {
        // Lies over everything outside the country being looked at, pins and names included.
        id: 'veil',
        type: 'fill',
        source: 'countries',
        filter: (focus ? ['!', inFocus] : ['==', ['get', 'code'], '-']) as never,
        paint: { 'fill-color': p.space, 'fill-opacity': 0.62, 'fill-antialias': false },
      },
      {
        id: 'focus-glow',
        type: 'line',
        source: 'countries',
        filter: inFocus,
        layout: { 'line-join': 'round' },
        paint: { 'line-color': focusColour, 'line-width': byZoom(2, 11), 'line-blur': byZoom(1.5, 9), 'line-opacity': 0.5 },
      },
      {
        id: 'focus-line',
        type: 'line',
        source: 'countries',
        filter: inFocus,
        layout: { 'line-join': 'round' },
        paint: { 'line-color': focusColour, 'line-width': byZoom(0.7, 2.4) },
      },
      {
        id: 'stop-dots',
        type: 'circle',
        source: 'stops',
        paint: { 'circle-radius': 6, 'circle-color': p.trips, 'circle-stroke-color': '#2b1f00', 'circle-stroke-width': 2 },
      },
      {
        id: 'stop-names',
        type: 'symbol',
        source: 'stops',
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['sans-serif'],
          'text-size': 14,
          'text-max-width': 9,
          'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
          'text-radial-offset': 0.9,
          'text-justify': 'auto',
        },
        paint: { 'text-color': p.ink, 'text-halo-color': p.halo, 'text-halo-width': 1.6 },
      },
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

const OneMap = forwardRef<GlobeHandle, Props & { scheme: 'dark' | 'light' }>(function OneMap(props, ref) {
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
  const { scheme, look, flat = false, layer = null, focus = null, been, want, next, unable, places, notes, pin, sites = NO_SITES, seen = NONE, wanted = NONE, routes = NO_ROUTES, stops = NO_STOPS } = props
  const picked = useRef(layer)
  picked.current = layer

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
    const { start, onPin, only } = latest.current
    let map: MapLibreMap
    try {
      map = new MapLibreMap({
        container: box.current,
        style: makeStyle(world, PALETTES[scheme], latest.current.look, flat, picked.current),
        renderWorldCopies: !flat, // off also holds the centre near the equator, so not for the globe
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
    const whole = worldLevel(map, flat)
    const [lng, lat] = lastCamera?.center ?? [134, -20]
    map.jumpTo(spot(flat, lng, lat, Math.max(whole, lastCamera?.level ?? whole)))
    if (start) map.jumpTo(spot(flat, start.lng, start.lat, 7))

    let gone = false
    // 'style.load' rather than 'load': 'load' also waits for satellite tiles, which may never come.
    map.once('style.load', async () => {
      if (only?.length) frame(map, viewAround(only), 0, true) // the map only knows it's a globe by now
      await addStickers(map, PALETTES[scheme]).catch(() => {})
      if (!gone) setReady(map)
    })
    map.on('error', (e) => {
      if ((e as { sourceId?: string }).sourceId === 'satellite') setTilesFailed(true)
    })
    map.on('moveend', () => {
      const { lng, lat } = map.getCenter()
      const center = flat ? fromFlat(lng, lat) : ([lng, lat] as [number, number])
      if (!onPin && !only && center) lastCamera = { center, level: levelZoom(map) }
    })

    map.on('click', (e) => {
      const now = latest.current
      const at0 = flat ? fromFlat(e.lngLat.lng, e.lngLat.lat) : e.lngLat.wrap().toArray()
      if (!at0) return // off the edge of the flat map
      const [lng, lat] = at0
      if (now.onPin) {
        now.onPin({ lng, lat }, countryAt(world, lng, lat))
        return
      }
      const at = countryAt(world, lng, lat)
      if (now.onRoutes && now.layer === 'trips') {
        const near = map.queryRenderedFeatures([[e.point.x - 10, e.point.y - 10], [e.point.x + 10, e.point.y + 10]], { layers: ['routes'] })
        if (near.length) {
          now.onRoutes([...new Set(near.map((f) => String(f.properties.id)))])
          return
        }
      }
      if (!now.focus && levelZoom(map) < worldLevel(map) + 0.45) {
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
      const close = map.getZoom() >= ICON_ZOOM
      const sites = new Set(map.queryRenderedFeatures(around(close ? 14 : 8), { layers: ['site-dots'] }).map((f) => String(f.properties.id)))
      if (sites.size) {
        now.onSites?.([...sites])
        return
      }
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
  }, [world, scheme, flat])

  // Looks share one style: swap the paint, keep the camera.
  useEffect(() => {
    if (!ready || !world) return
    setTilesFailed(false)
    const style = makeStyle(world, PALETTES[scheme], look, flat, layer, focus)
    ready.setLayerZoomRange('names', 2.2, look === 'satellite' ? 5 : 24)
    for (const id of ['routes', 'route-edge']) ready.setLayoutProperty(id, 'visibility', layer === 'trips' ? 'visible' : 'none')
    for (const l of style.layers) {
      if (l.type === 'raster') ready.setLayoutProperty(l.id, 'visibility', look === 'satellite' ? 'visible' : 'none')
      else if (['back', 'sea', 'veil', 'focus-glow', 'focus-line', 'countries', 'borders', 'names', 'unable', 'dots', 'again', 'place-dots', 'site-dots', 'site-names', 'routes'].includes(l.id)) {
        if (/^(site|focus|veil)/.test(l.id) && 'filter' in l) ready.setFilter(l.id, l.filter)
        for (const [k, v] of Object.entries(l.paint ?? {})) ready.setPaintProperty(l.id, k as never, v as never)
      }
    }
  }, [ready, world, look, scheme, flat, layer, focus])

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
      set(unable, { unable: true })
    }
  }, [ready, been, want, next, unable])

  useEffect(() => {
    ready?.getSource<GeoJSONSource>('places')?.setData(placePoints(places, flat))
  }, [ready, places, flat])
  useEffect(() => {
    ready?.getSource<GeoJSONSource>('notes')?.setData(notePoints(notes, flat))
  }, [ready, notes, flat])
  useEffect(() => {
    ready?.getSource<GeoJSONSource>('sites')?.setData(sitePoints(sites, seen, wanted, flat))
  }, [ready, sites, seen, wanted, flat])
  useEffect(() => {
    ready?.getSource<GeoJSONSource>('routes')?.setData(routeShapes(routes, flat))
  }, [ready, routes, flat])
  useEffect(() => {
    ready?.getSource<GeoJSONSource>('stops')?.setData(points(stops.map((s) => ({ ...s, name: s.label, icon: '' })), flat))
  }, [ready, stops, flat])
  useEffect(() => {
    ready?.getSource<GeoJSONSource>('pin')?.setData(pinPoint(pin, flat))
  }, [ready, pin, flat])

  // On the next frame, once the card is there to be measured.
  const framed = (view: View, roomy = false) => requestAnimationFrame(() => mapRef.current && frame(mapRef.current, view, undefined, roomy))

  useImperativeHandle(
    ref,
    () => ({
      showCountry: (code) => {
        const view = world && countryView(world, code)
        if (view) framed(view)
      },
      showPoint: (p) => {
        framed({ ...p, span: 4 })
      },
      showRoutes: () => {
        const lines = latest.current.routes?.map((r) => r.points).filter((at) => at.length) ?? []
        if (lines.length) framed(viewAround(...lines), true)
      },
      showWorld: () => {
        const map = mapRef.current
        if (!map) return
        const { lng, lat } = map.getCenter()
        const level = worldLevel(map)
        if (isFlat(map)) map.easeTo({ center: [lng, 0], zoom: level, duration: 900 })
        else map.easeTo({ ...spot(false, lng, Math.max(-35, Math.min(35, lat)), level), duration: 900 })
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

// Each view and colour scheme is a map of its own: starting afresh means nothing touches a map that's gone.
const GlobeMap = forwardRef<GlobeHandle, Props>(function GlobeMap(props, ref) {
  const scheme = useScheme()
  return <OneMap key={`${scheme}-${props.flat ? 'flat' : 'globe'}`} ref={ref} scheme={scheme} {...props} />
})

export default GlobeMap
