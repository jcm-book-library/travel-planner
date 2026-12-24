// Builds the globe's country shapes and the "countries" checklist from Natural Earth (public domain).
//   1. Download ne_10m_admin_0_map_subunits.geojson from github.com/nvkelso/natural-earth-vector
//   2. npm i --no-save mapshaper@0.7
//   3. node tools/build-world.mjs path/to/ne_10m_admin_0_map_subunits.geojson
// Writes src/features/globe/world.topo.json and supabase/planner/seed/S001_countries.sql
import { readFileSync, writeFileSync } from 'node:fs'

const input = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const mapshaper = (await import(process.env.MAPSHAPER ?? 'mapshaper')).default
const countriesTs = readFileSync(new URL('../src/lib/countries.ts', import.meta.url), 'utf8')
const COUNTRIES = [...countriesTs.matchAll(/\["([A-Z]{2})", "(.+)"\]/g)].map((m) => [m[1], m[2]])
const known = new Set([...COUNTRIES.map(([c]) => c), 'GB-ENG', 'GB-NIR', 'GB-SCT', 'GB-WLS'])

// Territories the source files under their parent, by administering unit.
const BY_ADMIN = {
  'Saint Helena': 'SH',
  'South Georgia and the Islands': 'GS',
  'British Indian Ocean Territory': 'IO',
  'United States Minor Outlying Islands': 'UM',
}
// Areas without a code of their own follow the UN's view of the borders.
const BY_SUBUNIT = {
  Crimea: 'UA', Somaliland: 'SO', 'Northern Cyprus': 'CY', 'Cyprus No Mans Area': 'CY',
  'Dhekelia Sovereign Base Area': 'CY', 'Akrotiri Sovereign Base Area': 'CY',
  'US Naval Base Guantanamo Bay': 'CU', 'Baykonur Cosmodrome': 'KZ',
  // The UK is drawn as its four countries.
  England: 'GB-ENG', 'Northern Ireland': 'GB-NIR', Scotland: 'GB-SCT', Wales: 'GB-WLS',
  'Korean Demilitarized Zone (south)': 'KR', 'Korean Demilitarized Zone (north)': 'KP',
}
const codeOf = (p) => {
  const c = BY_SUBUNIT[p.SUBUNIT] ?? BY_ADMIN[p.ADMIN] ?? p.ISO_A2_EH.slice(0, 2)
  return known.has(c) ? c : ''
}

// Continent: the one holding most of the country's land; ocean islands are placed by hand.
const PLACED = {
  MU: 'Africa', SC: 'Africa', MV: 'Asia', IO: 'Asia', SH: 'Africa', TF: 'Antarctica', HM: 'Antarctica',
  GS: 'Antarctica', BV: 'Antarctica', RU: 'Europe', RE: 'Africa', YT: 'Africa', UM: 'Oceania', CX: 'Oceania', CC: 'Oceania', TK: 'Oceania',
}
const best = {}
for (const f of input.features) {
  const p = f.properties
  const code = codeOf(p)
  f.properties = { code }
  if (!code) continue
  const ring = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
  const size = ring.reduce((n, poly) => n + Math.abs(area(poly[0])), 0)
  if (!best[code] || size > best[code].size) best[code] = { size, continent: p.CONTINENT, lng: p.LABEL_X, lat: p.LABEL_Y }
}
function area(r) {
  let a = 0
  for (let i = 1; i < r.length; i++) a += (r[i][0] - r[i - 1][0]) * (r[i][1] + r[i - 1][1])
  return a / 2
}
best.TK ??= { lng: -171.85, lat: -9.17, size: 0 } // too small for the source file
Object.assign(best.SH, { lng: -5.71, lat: -15.96 }) // Saint Helena itself, not Tristan da Cunha
best.GB = { continent: 'Europe', lng: -1.4, lat: 52.61, size: 31 } // list entry only; its shape is the four above
for (const [code] of COUNTRIES) {
  if (!best[code]) throw new Error(`No shape for ${code}`)
  best[code].continent = PLACED[code] ?? best[code].continent
}
const unplaced = COUNTRIES.filter(([c]) => /ocean/.test(best[c].continent)).map(([c]) => c)
if (unplaced.length) throw new Error(`Place by hand: ${unplaced}`)
for (const f of input.features) f.properties.tiny = f.properties.code && best[f.properties.code].size < 0.6 ? 1 : 0

// Small countries keep fine detail; everyone else is simplified. Shared borders still line up.
const out = await mapshaper.applyCommands(
  `-i in.json -dissolve code copy-fields=tiny -simplify variable interval='tiny ? 150 : 1800' keep-shapes ` +
    `-each 'delete this.properties.tiny' -o world.topojson format=topojson quantization=200000 id-field=code`,
  { 'in.json': input },
)
const topo = JSON.parse(out['world.topojson'])
const layer = Object.values(topo.objects)[0]
for (const g of layer.geometries) {
  const b = best[g.id]
  if (b) g.properties = { continent: b.continent, lng: +b.lng.toFixed(2), lat: +b.lat.toFixed(2) }
  else delete g.id
}
topo.objects = { countries: layer }
writeFileSync(new URL('../src/features/globe/world.topo.json', import.meta.url), JSON.stringify(topo))

// UN members: everything on the list except these.
const NOT_UN = new Set(
  ('AX AS AI AQ AW BM BV IO VG BQ KY CX CC CK CW FK FO GF PF TF GI GL GP GU GG HM HK IM JE XK MO MQ YT MS NC NU ' +
    'NF MP PS PN PR RE GS BL SH MF PM SX SJ TW TK TC UM VI VA WF EH').split(' '),
)
const rows = COUNTRIES.map(([code, name], i) => {
  const b = best[code]
  const extra = JSON.stringify({ un: !NOT_UN.has(code), continent: b.continent })
  return `  ('countries', '${code}', '${name.replaceAll("'", "''")}', '${code}', ${b.lat.toFixed(2)}, ${b.lng.toFixed(2)}, 'country', '${extra}', ${i + 1})`
})
const un = COUNTRIES.filter(([c]) => !NOT_UN.has(c)).length
if (un !== 193) throw new Error(`Expected 193 UN members, got ${un}`)
writeFileSync(
  new URL('../supabase/planner/seed/S001_countries.sql', import.meta.url),
  `-- S001_countries: fills the built-in "countries" checklist (${rows.length} rows, ${un} UN members).
-- Made by tools/build-world.mjs; don't edit by hand. Run after P001_globe.sql.
-- Safe to run again: it updates names and points and never touches anyone's ticks.

insert into list_items (list_id, item_key, name, country_code, lat, lng, kind, extra, sort) values
${rows.join(',\n')}
on conflict (list_id, item_key) do update
  set name = excluded.name, country_code = excluded.country_code, lat = excluded.lat, lng = excluded.lng,
      kind = excluded.kind, extra = excluded.extra, sort = excluded.sort, deleted_at = null;
`,
)
console.log(`${layer.geometries.length} shapes, ${rows.length} countries, ${un} UN members`)
