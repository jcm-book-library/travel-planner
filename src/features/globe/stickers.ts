import type { Map as MapLibreMap } from 'maplibre-gl'
import type { PlaceKind } from './types'

// Our own simple icons on a 24 x 24 grid.
const PATHS: Record<PlaceKind | 'note', string> = {
  city: 'M4 20V9h6v11M10 20V4h6v16M16 20v-8h4v8M3 20h18',
  town: 'M4 20v-8l5-4 5 4v8M14 20v-6l3-2 3 2v6M3 20h18',
  site: 'M4 9l8-5 8 5M4 20h16M6 9v11M10 9v11M14 9v11M18 9v11',
  venue: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8',
  nature: 'M3 20l6-11 4 6 3-4 5 9z',
  home: 'M4 11l8-7 8 7M6 10v10h12V10',
  other: 'M12 4l2.5 5 5.5.8-4 3.9.9 5.5L12 16.6 7.1 19.2 8 13.7 4 9.8 9.5 9z',
  note: 'M7 4h8l3 3v13H7zM10 11h5M10 15h5',
}

export interface Palette {
  sea: string
  land: string
  border: string
  been: string
  want: string
  next: string
  unable: string
  unesco: string
  trips: string
  space: string
  ink: string
  halo: string
  surface: string
}

export const PALETTES: Record<'dark' | 'light', Palette> = {
  dark: {
    sea: '#143553', land: '#4a5665', border: '#0d1a27', been: '#3fc47a', want: '#4d9ff0', next: '#a582f5', unable: '#ff7b72', unesco: '#ff8ad1', trips: '#ffd84d', space: '#05070a',
    ink: '#e9edf2', halo: '#05070a', surface: '#10141a',
  },
  light: {
    sea: '#b4d7ef', land: '#f6f4ee', border: '#8fa1b1', been: '#5fcb8e', want: '#6fb1f2', next: '#b294f2', unable: '#d43c36', unesco: '#c22a86', trips: '#ffd84d', space: '#eef1f5',
    ink: '#16202b', halo: '#ffffff', surface: '#ffffff',
  },
}

const SIZE = 34

function svg(path: string, fill: string, stroke: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE * 2}" height="${SIZE * 2}" viewBox="0 0 34 34">` +
    `<circle cx="17" cy="17" r="15" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>` +
    `<path d="${path}" transform="translate(7.4 7.4) scale(.8)" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  )
}

/** Filled stickers for places I've been, outlined ones for notes. */
export async function addStickers(map: MapLibreMap, p: Palette): Promise<void> {
  await Promise.all(
    Object.entries(PATHS).map(async ([name, path]) => {
      const img = new Image(SIZE * 2, SIZE * 2)
      img.src = `data:image/svg+xml,${encodeURIComponent(name === 'note' ? svg(path, p.surface, p.want) : svg(path, p.been, '#0b1a11'))}`
      await img.decode()
      if (!map.hasImage(`sticker-${name}`)) map.addImage(`sticker-${name}`, img, { pixelRatio: 2 })
    }),
  )
}
