// Builds the type-a-name city list from GeoNames (CC BY 4.0, credited in the app).
//   npm i --no-save all-the-cities@3.1.0 && node tools/build-cities.mjs
// Writes src/features/globe/cities.json: biggest first, one "name|country|region|lat|lng" per line.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'

const all = createRequire(import.meta.url)(process.env.CITIES ?? 'all-the-cities')
const AU = { '01': 'ACT', '02': 'NSW', '03': 'NT', '04': 'QLD', '05': 'SA', '06': 'TAS', '07': 'VIC', '08': 'WA' }
const SKIP = new Set(['PPLX', 'PPLH', 'PPLQ', 'PPLW', 'PPLCH', 'PPLR']) // suburbs, and places that are gone
const seen = new Map()
// The source lists a few towns twice, a street or two apart; keep the bigger one.
const isRepeat = (c) => {
  const key = `${c.name}|${c.country}`
  const [lng, lat] = c.loc.coordinates
  const others = seen.get(key) ?? []
  seen.set(key, [...others, [lng, lat]])
  return others.some(([x, y]) => Math.abs(x - lng) < 0.3 && Math.abs(y - lat) < 0.3)
}
const rows = all
  .filter((c) => c.featureCode === 'PPLC' || (c.population >= 5000 && !SKIP.has(c.featureCode)))
  .sort((a, b) => b.population - a.population)
  .filter((c) => !isRepeat(c))
const region = (c) => (c.country === 'US' ? c.adminCode : c.country === 'AU' ? (AU[c.adminCode] ?? '') : '')
const text = rows
  .map((c) => {
    const [lng, lat] = c.loc.coordinates
    return [c.name.replaceAll('|', ' '), c.country, region(c), +lat.toFixed(2), +lng.toFixed(2)].join('|')
  })
  .join('\n')
const cities = rows.filter((c) => c.population >= 100_000).length // the rest are offered as towns
writeFileSync(new URL('../src/features/globe/cities.json', import.meta.url), JSON.stringify({ cities, text }))
console.log(`${rows.length} places, ${cities} of them cities`)
