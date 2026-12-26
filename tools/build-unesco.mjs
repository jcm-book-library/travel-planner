// Builds the "unesco" checklist from UNESCO's open World Heritage List (CC BY-SA 4.0, credit UNESCO).
//   1. Download https://data.unesco.org/api/explore/v2.1/catalog/datasets/whc001/exports/json
//   2. node tools/build-unesco.mjs path/to/that.json 2026-12-20   (the date the list was last changed)
// Writes supabase/planner/seed/S003_unesco.sql
import { readFileSync, writeFileSync } from 'node:fs'
import { feature } from 'topojson-client'

const [, , file, asOf] = process.argv
if (!/^\d{4}-\d\d-\d\d$/.test(asOf ?? '')) throw new Error('Give the date of the list, like 2026-12-20')
const rows = JSON.parse(readFileSync(file, 'utf8'))
const topo = JSON.parse(readFileSync(new URL('../src/features/globe/world.topo.json', import.meta.url), 'utf8'))
const shapes = feature(topo, topo.objects.countries)
  .features.filter((f) => f.id && f.geometry)
  .map((f) => ({ code: f.id, polys: f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates }))

// UNESCO files these under the country they belong to; the app ticks them separately.
const PARTS = {
  GB: ['GB-ENG', 'GB-NIR', 'GB-SCT', 'GB-WLS', 'BM', 'GI', 'PN', 'SH'],
  CN: ['HK', 'MO'],
  DK: ['GL', 'FO'],
  FR: ['GF', 'GP', 'MQ', 'NC', 'PF', 'PM', 'RE', 'TF', 'YT'],
  NL: ['AW', 'BQ', 'CW', 'SX'],
  US: ['PR', 'VI', 'GU', 'UM'],
}
// No point in the source.
const POINTS = {
  868: [1.44, 43.61], // Routes of Santiago in France: Toulouse, one of its stops
  1567: [2.77, 50.38], // First World War sites: near Notre-Dame-de-Lorette
}
// Too small or too far out for the shapes.
const PLACED = { 1110: ['MO'] }
// The source's list of parts leaves out the Antonine Wall in Scotland.
const ALSO = { 430: ['GB-SCT'] }
// UNESCO gives no country for this one, so it's listed under both.
const NO_COUNTRY = { 148: ['IL', 'PS'] }

const inRing = (ring, x, y) => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
const at = (x, y) => shapes.find((s) => s.polys.some((p) => p.filter((r) => inRing(r, x, y)).length % 2 === 1))?.code
const far = (a, b) => Math.hypot((a[0] - b[0]) * Math.cos((a[1] * Math.PI) / 180), a[1] - b[1])
/** The country here, or the nearest border within about 100 km (small islands, harbours), out of `codes`. */
function within(point, codes) {
  const here = at(...point)
  if (codes.includes(here)) return here
  let best = [1, undefined]
  for (const s of shapes) if (codes.includes(s.code)) for (const p of s.polys) for (const v of p[0]) {
    const d = far(point, v)
    if (d < best[0]) best = [d, s.code]
  }
  return best[1]
}

const missing = []
const items = rows.map((r) => {
  const id = Number(r.id_no)
  const parts = JSON.parse(r.components_list || '[]')
    .map((c) => [Number(c.longitude), Number(c.latitude)])
    .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y) && (x || y))
  const middle = r.geo_point_2d ? [r.geo_point_2d.lon, r.geo_point_2d.lat] : POINTS[id]
  if (!middle) throw new Error(`No point for ${id} ${r.name_en}`)
  // The part nearest the middle, so the pin is on a real place and not at sea between them.
  const point = parts.length > 1 ? parts.reduce((a, b) => (far(middle, b) < far(middle, a) ? b : a)) : middle
  const spots = parts.length ? parts : [point]
  const countries = PLACED[id] ?? NO_COUNTRY[id] ?? (r.iso_codes ?? []).flatMap((iso) => {
    if (!PARTS[iso]) return [iso]
    const found = [...new Set(spots.map((s) => within(s, [iso, ...PARTS[iso]])).filter(Boolean))]
    // A spot in another country finds nothing here, which is fine as long as one spot does.
    if (!found.length) missing.push(`${id} ${r.name_en} (${iso})`)
    return found.length ? found : [iso]
  })
  return {
    id, name: r.name_en.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(), lng: point[0], lat: point[1],
    iso: NO_COUNTRY[id] ? null : (r.iso_codes ?? [])[0],
    extra: {
      countries: [...countries, ...(ALSO[id] ?? [])].sort(), inscribed: Number(String(r.date_inscribed).slice(0, 4)), category: r.category.toLowerCase(),
      ...(String(r.danger) === 'true' && { danger: true }),
    },
  }
})
for (const i of items) if (!i.extra.countries.length || !i.extra.inscribed) throw new Error(`Check ${i.id} ${i.name}`)
if (missing.length) console.warn('Left under the parent country:\n' + missing.join('\n'))

items.sort((a, b) => a.name.localeCompare(b.name, 'en'))
const q = (s) => (s === null ? 'null' : `'${s.replaceAll("'", "''")}'`)
writeFileSync(
  new URL('../supabase/planner/seed/S003_unesco.sql', import.meta.url),
  `-- S003_unesco: fills the built-in "unesco" checklist (${items.length} sites, UNESCO's list as at ${asOf}).
-- From UNESCO's World Heritage List, https://data.unesco.org/explore/dataset/whc001/, CC BY-SA 4.0
-- (https://creativecommons.org/licenses/by-sa/4.0/). Shortened, and points and countries adjusted; this file has the same licence.
-- Made by tools/build-unesco.mjs; don't edit by hand. Run after P001_globe.sql.
-- Safe to run again: it updates the sites and never touches anyone's ticks.

insert into list_items (list_id, item_key, name, country_code, lat, lng, kind, extra, sort) values
${items
  .map((i, n) => `  ('unesco', '${i.id}', ${q(i.name)}, ${q(i.iso)}, ${i.lat.toFixed(3)}, ${i.lng.toFixed(3)}, '${i.extra.category === 'natural' ? 'nature' : 'site'}', ${q(JSON.stringify(i.extra))}, ${n + 1})`)
  .join(',\n')}
on conflict (list_id, item_key) do update set
  name = excluded.name, country_code = excluded.country_code, lat = excluded.lat, lng = excluded.lng,
  kind = excluded.kind, extra = excluded.extra, sort = excluded.sort, deleted_at = null;

update lists set source = 'UNESCO World Heritage List (CC BY-SA 4.0)', as_of = '${asOf}' where id = 'unesco';
`,
)
console.log(`${items.length} sites`)
