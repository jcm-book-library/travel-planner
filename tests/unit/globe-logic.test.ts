import sitesSql from '../../supabase/planner/seed/S003_unesco.sql?raw'
import type { Topology } from 'topojson-specification'
import { describe, expect, it, vi, afterEach } from 'vitest'
import worldText from '../../src/features/globe/world.topo.json?raw'
import { COUNTRIES, countryName, flagEmoji, TICKABLE, UK_NATIONS } from '../../src/lib/countries'
import citiesText from '../../src/features/globe/cities.json?raw'
import { readCities, searchCities } from '../../src/features/globe/cities'
import { readHits, readReply, reverseLookup, searchEverywhere } from '../../src/lib/geocode'
import { fromFlat, toFlat } from '../../src/features/globe/flat'
import { changeMark, countBeen, countriesFrom, flaggedCodes, knownPeople, parsePeople, parseYears, peopleText, pinnedNotes, sitesByCountry, splitUk, visitsTo, wantedCodes, yearsOf } from '../../src/features/globe/logic'
import { buildWorld, CONTINENTS, countryAt, countryView } from '../../src/features/globe/world'
import type { CountryItem, LogPlace, Mark, Site, Visit } from '../../src/features/globe/types'
import type { Note } from '../../src/features/notes/types'

const items: CountryItem[] = ['AT', 'LI', 'GL'].map((c) => ({ id: `id-${c}`, item_key: c, extra: { un: c !== 'GL' } }))
const mark = (c: string, state: Mark['state'], years: number[] = []): Mark => ({ id: `m-${c}`, list_item_id: `id-${c}`, state, years })
const place = (country_code: string | null, years: number[]): LogPlace => ({
  id: 'p', name: 'Made-up town', kind: 'town', country_code, lat: 1, lng: 1, years, note: null, times_about: null,
})

describe('years', () => {
  it('reads, sorts and drops repeats', () => {
    expect(parseYears(' 2019, 2014 2019', 2026)).toEqual([2014, 2019])
    expect(parseYears('', 2026)).toEqual([])
  })
  it('refuses typos and the future', () => {
    for (const bad of ['201', 'x', '2027', '1899', '2014, 20199']) expect(parseYears(bad, 2026)).toBeNull()
  })
})

describe('countries', () => {
  it('counts ticks and places together, not wishes', () => {
    const been = countriesFrom(items, [mark('AT', 'been', [2019]), mark('LI', 'want')], [place('AT', [2014]), place(null, [2001])])
    expect(been).toEqual([{ country_code: 'AT', years: [2014, 2019] }])
  })
  it('keeps the next trip apart from been and want', () => {
    const marks = [{ ...mark('AT', 'been'), next_trip: true }, { ...mark('LI', 'want'), next_trip: false }]
    expect(flaggedCodes(items, marks, 'next_trip')).toEqual(['AT'])
  })
  it('drops a wish once I have been', () => {
    const marks = [mark('AT', 'want'), mark('LI', 'want')]
    expect(wantedCodes(items, marks, [{ country_code: 'AT', years: [] }])).toEqual(['LI'])
  })
  it('counts only UN members in the %', () => {
    const un = new Set(['AT', 'LI'])
    expect(countBeen([], un)).toEqual({ countries: 0, territories: 0, un: 0 })
    expect(countBeen([{ country_code: 'AT', years: [] }, { country_code: 'GL', years: [] }], un)).toEqual({ countries: 1, territories: 1, un: 1 })
  })
  it('pins only open notes that have a point', () => {
    const n = (id: string, lat: number | null, status: string) => ({ id, lat, lng: lat, status }) as Note
    expect(pinnedNotes([n('a', 0, 'inbox'), n('b', null, 'inbox'), n('c', 1, 'done')]).map((x) => x.id)).toEqual(['a'])
  })
})

describe('the UK as four countries', () => {
  const b = (country_code: string, years: number[] = []) => ({ country_code, years })
  const un = new Set(['GB', 'AT', 'CN'])
  it('counts four in my number and once in the %', () => {
    expect(countBeen(UK_NATIONS.map(([c]) => b(c)), un)).toEqual({ countries: 4, territories: 0, un: 1 })
    expect(countBeen([b('GB')], un)).toEqual({ countries: 1, territories: 0, un: 1 })
    expect(countBeen([b('GB'), b('GB-SCT')], un)).toEqual({ countries: 1, territories: 0, un: 1 })
  })
  it('counts the Vatican as a country, Hong Kong and Macau as territories', () => {
    expect(countBeen([b('VA'), b('HK'), b('MO')], un)).toEqual({ countries: 1, territories: 2, un: 0 })
  })
  it('uses a pin to say which one', () => {
    expect(splitUk([b('GB', [2014])], [b('GB-WLS', [2014])], false)).toEqual([b('GB-WLS', [2014])])
    expect(splitUk([b('GB', [2014])], [b('GB', [2014])], false)).toEqual([b('GB', [2014])])
    expect(splitUk([b('GB', [2001]), b('GB-SCT', [2019])], [b('GB-SCT', [2016])], true)).toEqual([
      b('GB', [2001]), b('GB-SCT', [2016, 2019]),
    ])
  })
  it('offers the four instead of the UK, with names and flags', () => {
    const codes = TICKABLE.map(([c]) => c)
    expect(codes).not.toContain('GB')
    expect(codes).toHaveLength(COUNTRIES.length + 3)
    expect(countryName('GB-WLS')).toBe('Wales')
    expect(flagEmoji('GB-SCT')).toBe('\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}')
    expect(flagEmoji('GB-NIR')).toBe('')
  })
})

describe('world shapes', () => {
  const world = buildWorld(JSON.parse(worldText) as Topology)
  it('has a shape, a name and a continent for every country', () => {
    const codes = new Set(world.shapes.features.map((f) => f.properties.code))
    expect(COUNTRIES.map(([c]) => c).filter((c) => !codes.has(c))).toEqual(['GB'])
    expect(UK_NATIONS.every(([c]) => codes.has(c))).toBe(true)
    for (const f of world.shapes.features) if (f.properties.code) expect(CONTINENTS[f.properties.continent]).toBeDefined()
  })
  it.each([
    ['AU', 134, -25], ['LI', 9.55, 47.15], ['LS', 28.2, -29.6], ['SM', 12.46, 43.94],
    ['VA', 12.4525, 41.9035], ['GB-SCT', -3.2, 55.94], ['GB-WLS', -3.2, 51.49], ['GB-ENG', -0.12, 51.5], ['GB-NIR', -5.94, 54.59],
    ['HK', 114.17, 22.38], ['MO', 113.55, 22.19], ['IT', 12.4663, 41.903], ['IT', 12.49, 41.89], ['MC', 7.42, 43.738],
    ['RE', 55.5, -21.1], ['GL', -40, 72], ['UA', 34.2, 45.2], ['AU', 494, -25], [null, -150, 0],
  ])('finds %s at %d, %d', (code, lng, lat) => {
    expect(countryAt(world, lng, lat)).toBe(code)
  })
  it('frames mainland France, not its islands', () => {
    const v = countryView(world, 'FR')!
    expect(v.span).toBeLessThan(12)
    expect(v.lat).toBeGreaterThan(44)
  })
})

describe('flat map', () => {
  it('goes there and back', () => {
    for (const [lng, lat] of [[0, 0], [145, -38], [-170, 71], [179, -85], [12.5, 41.9]]) {
      const back = fromFlat(...toFlat(lng, lat))!
      expect(back[0]).toBeCloseTo(lng, 4)
      expect(back[1]).toBeCloseTo(lat, 4)
    }
  })
  it('knows the edge of the world', () => {
    expect(toFlat(180, 0)[0]).toBeCloseTo(180, 6)
    expect(fromFlat(179, 60)).toBeNull()
    expect(fromFlat(0, 80)).toBeNull()
  })
})

describe('changing a mark', () => {
  const been = { id: '1', list_item_id: 'AT', state: 'been' as const, years: [2014] }
  it('keeps the rest when marking somewhere unable', () => {
    expect(changeMark(been, { unable: true })).toEqual({ state: 'been', years: [2014], unable: true })
    expect(changeMark(undefined, { unable: true })).toEqual({ state: 'none', years: [], unable: true })
  })
  it('keeps unable when the visit is removed, and drops the mark once nothing is left', () => {
    expect(changeMark({ ...been, unable: true }, { state: 'none' })).toEqual({ state: 'none', years: [], unable: true })
    expect(changeMark({ ...been, unable: true, state: 'none' }, { unable: false })).toBeNull()
    expect(changeMark(been, { state: 'none' })).toBeNull()
  })
})

describe('city search', () => {
  const list = readCities(JSON.parse(citiesText))
  const names = (q: string, c: string | null = null) => searchCities(list, q, c).map((f) => `${f.name} ${f.country_code}`)
  it('finds a city by its first letters, biggest first', () => {
    expect(names('tbi')[0]).toBe('Tbilisi GE')
    expect(names('melb')[0]).toBe('Melbourne AU')
    expect(searchCities(list, 'melb', null)[0]).toMatchObject({ kind: 'city', region: 'VIC' })
  })
  it('ignores accents and case', () => expect(names('HOI AN')).toContain('Hội An VN'))
  it('finds a later word', () => expect(names('janeiro')[0]).toBe('Rio de Janeiro BR'))
  it('can stay inside one country', () => expect(names('mel', 'GB').every((n) => n.endsWith('GB'))).toBe(true))
  it('waits for two letters', () => expect(names('m')).toEqual([]))
  it('has sensible points and only known countries', () => {
    const known = new Set(COUNTRIES.map(([c]) => c))
    expect(list.found.filter((f) => !known.has(f.country_code!) || !(Math.abs(f.lat) <= 90 && Math.abs(f.lng) <= 180))).toEqual([])
  })
})

describe('pin look-up', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('takes the town and an upper-case country', () => {
    expect(readReply({ name: 'X', address: { town: 'Madeupton', state: 'S', country_code: 'lv' } })).toEqual({
      label: 'Madeupton', country_code: 'LV',
    })
    expect(readReply({})).toEqual({ label: '', country_code: null })
  })
  it('reads search results and drops nameless ones', () => {
    const hits = readHits([
      { name: 'Madeup Park', lat: '1.234567', lon: '2', type: 'stadium', addresstype: 'leisure', address: { country_code: 'lv', state: 'S' } },
      { name: '', lat: '1', lon: '1' },
    ])
    expect(hits).toEqual([{ name: 'Madeup Park', country_code: 'LV', region: 'S', lat: 1.23457, lng: 2, type: 'stadium' }])
  })
  it('gives null when the service fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')))
    expect(await reverseLookup(1, 2)).toBeNull()
    expect(await searchEverywhere('x', null)).toBeNull()
  })
})

describe('UNESCO sites', () => {
  const site = (id: string, ...countries: string[]): Site => ({
    id, item_key: id, name: id, lat: 0, lng: 0, extra: { countries, inscribed: 2000, category: 'cultural' },
  })
  it('puts a site that crosses a border under both countries', () => {
    const by = sitesByCountry([site('a', 'AT', 'HU'), site('b', 'AT')], new Set(['a']))
    expect(by.get('AT')).toMatchObject({ seen: 1 })
    expect(by.get('AT')!.sites).toHaveLength(2)
    expect(by.get('HU')).toMatchObject({ seen: 1 })
    expect(by.get('FR')).toBeUndefined()
  })
  it('the list only uses countries the app can tick', () => {
    const extras = [...sitesSql.matchAll(/'(\{"countries".*?\})'/g)].map((m) => JSON.parse(m[1]) as Site['extra'])
    expect(extras.length).toBeGreaterThan(1200)
    const known = new Set([...COUNTRIES, ...UK_NATIONS].map(([c]) => c))
    expect(extras.flatMap((e) => e.countries).filter((c) => !known.has(c) || c === 'GB')).toEqual([])
  })
})

describe('visits', () => {
  const visit = (id: string, visited_on: string | null, people: string[] | null = null, others: number | null = null): Visit => ({
    id, place_id: 'p', visited_on, date_kind: visited_on ? 'day' : null, people, others, note: null, trip_id: null, trip_sort: null,
  })
  const visits = [visit('a', '1998-01-01', ['Maya']), visit('b', null), visit('c', '2022-09-03', ['Tom', 'Maya']), visit('d', '2022-01-01')]
  it('puts the latest first and the undated last', () => {
    expect(visitsTo([...visits, { ...visit('x', '2023-01-01'), place_id: 'q' }], 'p').map((v) => v.id)).toEqual(['c', 'd', 'a', 'b'])
    expect(yearsOf(visits)).toEqual([1998, 2022])
  })
  it('says who was there', () => {
    expect(peopleText({ people: ['Maya', 'Tom'], others: 11 })).toBe('Maya, Tom and 11 others')
    expect(peopleText({ people: ['Maya', 'Tom'], others: null })).toBe('Maya and Tom')
    expect(peopleText({ people: ['Maya'], others: null })).toBe('Maya')
    expect(peopleText({ people: [], others: 1 })).toBe('1 other')
    expect(peopleText({ people: [], others: null })).toBe('On my own')
    expect(peopleText({ people: null, others: null })).toBe('')
  })
  it('keeps one spelling for each person', () => {
    expect(knownPeople(visits)).toEqual(['Maya', 'Tom'])
    expect(parsePeople(' maya , Andy and Tom, maya,', ['Maya', 'Tom'])).toEqual(['Maya', 'Andy', 'Tom'])
  })
})
