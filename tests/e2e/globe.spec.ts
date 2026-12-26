import { test, expect, type Page } from '@playwright/test'

// Runs without a database, so ticks and places live in memory. All data is made up.
// Outside services are faked, so tests never call them.
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

async function open(page: Page) {
  const seen = { lookups: 0, tiles: 0 }
  await page.route('https://nominatim.openstreetmap.org/**', (r) => {
    seen.lookups++
    return r.fulfill({
      json: r.request().url().includes('/search')
        ? [{ name: 'Madeup Village', lat: '47.5', lon: '13.6', addresstype: 'village', address: { country_code: 'at' } }]
        : { address: { town: 'Madeupton', country_code: 'au' } },
      headers: { 'access-control-allow-origin': '*' },
    })
  })
  await page.route('https://tiles.maps.eox.at/**', (r) => {
    seen.tiles++
    return r.fulfill({ body: PIXEL, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } })
  })
  await page.goto('./')
  await expect(page.locator('.globe-map[data-ready=yes]')).toBeVisible({ timeout: 20_000 })
  return seen
}

async function findCountry(page: Page, name: string) {
  await page.getByRole('button', { name: '+ Add', exact: true }).click()
  await page.getByRole('searchbox', { name: /Country, city/ }).fill(name)
  await page.getByRole('list', { name: 'Countries' }).getByRole('button', { name }).first().click()
}

/** Where the thing in focus is framed: the middle of the space above the card on a phone, of the whole map on a laptop. */
async function framed(page: Page) {
  const box = (await page.locator('.globe-canvas').last().boundingBox())!
  const x = box.x + box.width / 2
  if (box.width >= 1000) return { x, y: box.y + box.height / 2 }
  const top = (await page.locator('.view-switch').boundingBox())!
  const card = (await page.locator('.country-card').boundingBox())!
  return { x, y: (top.y + top.height + card.y) / 2 }
}

const count = (page: Page, what: string, n: number) =>
  expect(page.locator('.globe-counts')).toContainText(`${what}${n}`)

async function tapMiddle(page: Page) {
  const box = (await page.locator('.globe-canvas').last().boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
}

const noSidewaysScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

for (const [name, width, height, scheme] of [
  ['phone', 390, 844, 'dark'],
  ['desktop', 1280, 800, 'light'],
] as const) {
  test.describe(`globe ${name} ${scheme}`, () => {
    test.use({ viewport: { width, height }, colorScheme: scheme, serviceWorkers: 'block', reducedMotion: 'reduce' })

    test('tick a country, add years, untick', async ({ page }) => {
      await open(page)
      await findCountry(page, 'Austria')
      const card = page.getByRole('region', { name: 'Country' })
      await card.getByRole('button', { name: 'Want to go' }).click()
      await expect(card.getByRole('button', { name: '✓ Want to go' })).toBeVisible()
      await card.getByRole('button', { name: 'Been' }).click()
      await count(page, 'Countries', 1)
      await card.getByRole('button', { name: 'Add years' }).click()
      await card.getByLabel('Years').fill('20144')
      await card.getByRole('button', { name: 'Save years' }).click()
      await expect(card.getByRole('alert')).toBeVisible()
      await card.getByLabel('Years').fill('2019, 2014')
      await card.getByRole('button', { name: 'Save years' }).click()
      await expect(card.getByText('Been · 2014, 2019')).toBeVisible()
      await noSidewaysScroll(page)
      await card.getByRole('button', { name: '✓ Been' }).click()
      await card.getByRole('button', { name: 'Remove' }).click()
      await count(page, 'Countries', 0)
    })

    test('Vatican City can be tapped, and the list has its own search', async ({ page }) => {
      await open(page)
      await page.getByRole('button', { name: 'My list' }).click()
      await page.getByRole('button', { name: 'Find a country to tick' }).click()
      await page.getByRole('button', { name: 'Back' }).click()
      await page.getByRole('button', { name: 'Close' }).click()
      await findCountry(page, 'Vatican City')
      const card = page.getByRole('region', { name: 'Country' })
      const at = await framed(page)
      await card.getByRole('button', { name: 'Close' }).click()
      await page.mouse.click(at.x, at.y)
      await expect(card.getByRole('heading', { name: 'Vatican City' })).toBeVisible()
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/va-${test.info().title.length}-${page.viewportSize()!.width}.png` })
      await card.getByRole('button', { name: 'Close' }).click()
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/home-${page.viewportSize()!.width}.png` })
    })

    test('next trip, and going back somewhere', async ({ page }) => {
      await open(page)
      const card = page.getByRole('region', { name: 'Country' })
      await findCountry(page, 'Austria')
      await card.getByRole('button', { name: 'Next trip' }).click()
      await expect(card.getByRole('button', { name: '✓ Next trip' })).toBeVisible()
      await count(page, 'Countries', 0)
      await card.getByRole('button', { name: 'Been' }).click() // the trip happened
      await expect(card.getByRole('button', { name: 'Next trip', exact: true })).toHaveAttribute('aria-pressed', 'false')
      await card.getByRole('button', { name: 'Next trip' }).click() // and again
      await expect(card.getByText('going back next trip')).toBeVisible()
      await count(page, 'Countries', 1)
      await card.getByRole('button', { name: 'Close' }).click()
      for (const [name, tick] of [['Czechia', 'Want to go'], ['Hungary', 'Next trip'], ['Hong Kong', 'Been']]) {
        await findCountry(page, name)
        await card.getByRole('button', { name: tick }).click()
        await expect(card.getByRole('button', { name: `✓ ${tick}` })).toBeVisible()
        await card.getByRole('button', { name: 'Close' }).click()
      }
      await count(page, 'Territories', 1)
      await page.getByRole('button', { name: 'My list' }).click()
      const list = page.getByRole('dialog', { name: 'My list' })
      await expect(list.getByRole('heading', { name: 'Next trip (2)' })).toBeVisible()
      await expect(list.getByRole('heading', { name: 'Want to go (1)' })).toBeVisible()
      const box = (await list.boundingBox())!
      expect(box.x).toBeGreaterThan(40)
      expect(Math.round(box.x + box.width)).toBe(page.viewportSize()!.width)
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/list-${page.viewportSize()!.width}.png` })
      await page.mouse.click(15, 300) // beside the panel
      await expect(list).toBeHidden()
      await page.getByRole('link', { name: 'Insights' }).click()
      await expect(page.getByText('1 of the 193 UN countries')).toBeVisible()
    })

    test('Scotland and Wales are ticked on their own', async ({ page }) => {
      await open(page)
      const card = page.getByRole('region', { name: 'Country' })
      for (const name of ['Scotland', 'Wales']) {
        await findCountry(page, name)
        await card.getByRole('button', { name: 'Been' }).click()
        await expect(card.getByRole('button', { name: '✓ Been' })).toBeVisible()
        await page.waitForTimeout(300)
        if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/uk-${name}-${page.viewportSize()!.width}.png` })
        await card.getByRole('button', { name: 'Close' }).click()
      }
      await count(page, 'Countries', 2)
      await page.getByRole('button', { name: 'My list' }).click()
      const list = page.getByRole('dialog', { name: 'My list' })
      await expect(list.getByRole('button', { name: /Wales/ })).toBeVisible()
      await expect(list.getByRole('button', { name: /England|United Kingdom/ })).toHaveCount(0)
    })

    test('a tap on the whole globe goes to the continent, the next opens the country', async ({ page }) => {
      await open(page)
      await tapMiddle(page)
      await expect(page.getByRole('region', { name: 'Country' })).toBeHidden()
      await page.waitForTimeout(500)
      await tapMiddle(page)
      await expect(page.getByRole('heading', { name: 'Australia' })).toBeVisible()
    })

    test('drop a pin, save the place, edit and delete it', async ({ page }) => {
      const seen = await open(page)
      await page.getByRole('button', { name: '+ Add', exact: true }).click()
      await page.getByRole('button', { name: 'Drop a pin on the map instead' }).click()
      const picker = page.getByRole('dialog', { name: 'Drop a pin' })
      await expect(picker.locator('[data-ready=yes]')).toBeVisible({ timeout: 20_000 })
      await expect(picker.getByRole('button', { name: 'Use this pin' })).toBeDisabled()
      await tapMiddle(page)
      await expect(picker.getByText(/Pin in .*Australia/)).toBeVisible()
      expect(seen.lookups).toBe(0)
      await picker.getByRole('button', { name: 'Use this pin' }).click()
      const editor = page.getByRole('dialog', { name: 'Add a place', exact: true })
      await expect(editor.getByLabel('Name')).toHaveValue('Madeupton')
      expect(seen.lookups).toBe(1)
      await editor.getByLabel('Years').fill('2016')
      await noSidewaysScroll(page)
      await editor.getByRole('button', { name: 'Save' }).first().click()
      await expect(page.getByText('✓ Added Madeupton')).toBeVisible()
      await page.getByRole('button', { name: 'Close' }).click()
      await count(page, 'Countries', 1)

      await page.getByRole('button', { name: 'My list' }).click()
      await page.getByRole('button', { name: /Madeupton/ }).click()
      await page.getByRole('dialog', { name: 'Madeupton' }).getByRole('button', { name: 'Edit place' }).click()
      const edit = page.getByRole('dialog', { name: 'Edit place' })
      await edit.getByRole('button', { name: 'Delete' }).click()
      await edit.getByRole('button', { name: 'Delete place' }).click()
      await count(page, 'Countries', 0)
    })

    test('type a city, add it, then the next; search everywhere for a village', async ({ page }) => {
      const seen = await open(page)
      await page.getByRole('button', { name: '+ Add', exact: true }).click()
      const add = page.getByRole('dialog', { name: 'Add a country, city or place' })
      const field = add.getByRole('searchbox')
      await field.fill('salzb')
      await add.getByRole('button', { name: 'Salzburg Austria', exact: true }).click()
      const editor = page.getByRole('dialog', { name: 'Add a place', exact: true })
      await expect(editor.getByLabel('Name')).toHaveValue('Salzburg')
      await expect(editor.getByRole('button', { name: 'City' })).toHaveAttribute('aria-pressed', 'true')
      await editor.getByRole('button', { name: 'Save' }).first().click()
      await expect(add.getByText('✓ Added Salzburg')).toBeVisible()

      await field.fill('salzb')
      await expect(add.getByRole('button', { name: /Salzburg.*already added/ })).toBeVisible()
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/add-${page.viewportSize()!.width}.png` })
      await noSidewaysScroll(page)
      expect(seen.lookups).toBe(0) // typing never calls the outside service
      await field.fill('madeup village')
      await field.press('Enter')
      await add.getByRole('list', { name: 'Found everywhere' }).getByRole('button', { name: /Madeup Village/ }).click()
      expect(seen.lookups).toBe(1)
      await editor.getByRole('button', { name: 'Save' }).first().click()
      await add.getByRole('button', { name: 'Close' }).click()

      await findCountry(page, 'Austria')
      const card = page.getByRole('region', { name: 'Country' })
      await card.getByRole('button', { name: /Places 2/ }).click()
      await expect(card.getByRole('button', { name: /Salzburg/ })).toBeVisible()
      await expect(card.getByRole('button', { name: /Madeup Village/ })).toBeVisible()
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/card-${page.viewportSize()!.width}.png` })
      await card.getByRole('button', { name: '+ Add a city or place here' }).click()
      await field.fill('mel')
      await expect(add.getByRole('button', { name: /Melbourne/ })).toHaveCount(0)
      await add.getByRole('button', { name: /Only in/ }).click()
      await expect(add.getByRole('button', { name: /Melbourne VIC/ })).toBeVisible()
    })

    test('a place keeps every visit, with rough dates and who was there', async ({ page }) => {
      test.slow()
      await open(page)
      const shot = async (n: string) => {
        if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/visit-${n}-${width}.png` })
      }
      await page.getByRole('button', { name: '+ Add', exact: true }).click()
      const add = page.getByRole('dialog', { name: 'Add a country, city or place' })
      await add.getByRole('searchbox').fill('graz')
      await add.getByRole('button', { name: 'Graz Austria', exact: true }).click()
      const adding = page.getByRole('dialog', { name: 'Add a place', exact: true })
      await adding.getByLabel('Years').fill('2015')
      await adding.getByLabel('About how many times?').fill('5')
      await adding.getByRole('button', { name: 'Save' }).first().click()
      await add.getByRole('searchbox').fill('graz')
      await add.getByRole('button', { name: /Graz.*already added/ }).click()

      const place = page.getByRole('dialog', { name: 'Graz' })
      await expect(place.getByText('been about 5 times')).toBeVisible()
      await expect(place.getByRole('button', { name: /Latest visit\s*2015/ })).toBeVisible()
      await expect(place.getByText("4 more you haven't placed yet.")).toBeVisible()

      const visit = page.getByRole('dialog', { name: 'Add a visit' })
      const save = () => visit.getByRole('button', { name: 'Save' }).first().click()
      await place.getByRole('button', { name: '+ Add a visit' }).click()
      await visit.getByLabel('When').fill('31 Feb 2017')
      await save()
      await expect(visit.getByRole('alert')).toBeVisible()
      await visit.getByLabel('When').fill('sep 22')
      await expect(visit.getByText('September 2022')).toBeVisible()
      await visit.getByLabel('Who with').first().fill('Maya, Tom')
      await visit.getByLabel('And how many others?').fill('11')
      await visit.getByLabel('Note').fill('Made-up story about a tram.')
      await shot('edit')
      await noSidewaysScroll(page)
      await save()
      await expect(place.getByRole('button', { name: /Latest visit\s*Sep 22\s*Maya, Tom and 11 others/ })).toBeVisible()

      await place.getByRole('button', { name: '+ Add a visit' }).click()
      await visit.getByLabel('When').fill('about 1998')
      await visit.getByRole('button', { name: '+ Maya' }).click()
      await save()
      await place.getByRole('button', { name: '+ Add a visit' }).click()
      await visit.getByRole('button', { name: 'On my own' }).click()
      await save()
      await place.getByRole('button', { name: 'Previous visits 3' }).click()
      const rows = place.getByRole('list', { name: 'Previous visits' }).getByRole('button')
      await expect(rows).toHaveText([/2015/, /About 1998\s*Maya/, /No date\s*On my own/])
      await expect(place.getByText("1 more you haven't placed yet.")).toBeVisible()
      await shot('place')
      await noSidewaysScroll(page)

      await rows.nth(1).click()
      const edit = page.getByRole('dialog', { name: 'Edit visit' })
      await expect(edit.getByLabel('When')).toHaveValue('About 1998')
      await edit.getByRole('button', { name: 'Delete' }).click()
      await edit.getByRole('button', { name: 'Delete visit' }).click()
      await place.getByRole('button', { name: 'Previous visits 2' }).click()
      await expect(rows).toHaveCount(2)
      await place.getByRole('button', { name: 'Close' }).click()
      await page.getByRole('button', { name: 'My list' }).click()
      await expect(page.getByRole('button', { name: 'Graz Austria · 2015, 2022' })).toBeVisible()
      await expect(page.getByRole('button', { name: /Austria 2015, 2022/ }).first()).toBeVisible() // the country's years follow
    })

    test('pins are dots from far out and icons close in', async ({ page }) => {
      await open(page)
      await findCountry(page, 'Austria')
      const card = page.getByRole('region', { name: 'Country' })
      const add = page.getByRole('dialog', { name: 'Add a country, city or place' })
      const editor = page.getByRole('dialog', { name: 'Add a place', exact: true })
      await card.getByRole('button', { name: '+ Add a city or place here' }).click()
      for (const [name, kind] of [['Salzburg', 'City'], ['Graz', 'City'], ['Linz', 'Venue']]) {
        await add.getByRole('searchbox').fill(name)
        await add.getByRole('button', { name: `${name} Austria`, exact: true }).click()
        await editor.getByRole('button', { name: new RegExp(kind) }).click()
        await editor.getByRole('button', { name: 'Save' }).first().click()
      }
      await add.getByRole('button', { name: 'Close' }).click()
      const width = page.viewportSize()!.width
      const shot = async (n: string) => {
        await page.waitForTimeout(500)
        if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/pins-${n}-${width}.png` })
      }
      await shot('far')
      const box = (await page.locator('.globe-canvas').boundingBox())!
      await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.3)
      for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -120)
      await shot('near')
      await noSidewaysScroll(page)
    })

    test('dots light up one colour, unable sits beside been, and the flat map works', async ({ page }) => {
      test.slow()
      await open(page)
      const card = page.getByRole('region', { name: 'Country' })
      for (const [name, ...ticks] of [['Austria', 'Been'], ['Hungary', 'Been', 'Unable'], ['Poland', 'Next trip'], ['Italy', 'Want to go'], ['Ukraine', 'Unable'], ['Australia', 'Been']]) {
        await findCountry(page, name)
        for (const t of ticks) {
          await card.getByRole('button', { name: t, exact: true }).click()
          await expect(card.getByRole('button', { name: `✓ ${t}` })).toBeVisible()
        }
        await card.getByRole('button', { name: 'Close' }).click()
      }
      await count(page, 'Countries', 3)
      const shot = async (n: string) => {
        await page.waitForTimeout(400)
        if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/main-${n}-${page.viewportSize()!.width}.png` })
      }
      await findCountry(page, 'Hungary')
      await expect(card.getByText(/Been.*unable to go for now/)).toBeVisible()
      await shot('card')
      await card.getByRole('button', { name: 'Close' }).click()
      await shot('all')
      const dots = page.getByRole('group', { name: 'Show only' })
      const unable = dots.getByRole('button', { name: 'Unable to go' })
      await unable.click()
      await expect(unable).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator(':text("2 countries"):visible').first()).toBeVisible()
      await shot('unable')
      await unable.click()
      await expect(unable).toHaveAttribute('aria-pressed', 'false')

      await page.getByRole('button', { name: 'Map', exact: true }).click()
      await expect(page.locator('.globe-map[data-ready=yes]')).toBeVisible({ timeout: 20_000 })
      await expect(page.getByRole('button', { name: 'Satellite' })).toHaveCount(0)
      await shot('map-near')
      await page.getByRole('button', { name: 'Recentre' }).click()
      await shot('map')
      await noSidewaysScroll(page)
      await page.emulateMedia({ colorScheme: scheme === 'dark' ? 'light' : 'dark' }) // the phone changes at sunset
      await expect(page.locator('.globe-map[data-ready=yes]')).toBeVisible({ timeout: 20_000 })
      await page.emulateMedia({ colorScheme: scheme })
      await expect(page.locator('.globe-map[data-ready=yes]')).toBeVisible({ timeout: 20_000 })
      await findCountry(page, 'Austria') // flies there; the tap reads the flat map back into a country
      const at = await framed(page)
      await card.getByRole('button', { name: 'Close' }).click()
      await page.mouse.click(at.x, at.y)
      await expect(card.getByRole('heading', { name: 'Austria' })).toBeVisible()
      await page.reload()
      await expect(page.getByRole('button', { name: 'Map', exact: true })).toHaveAttribute('aria-pressed', 'true')
    })

    test('tapping a country zooms to it and focuses on it', async ({ page }) => {
      test.slow()
      await open(page)
      const card = page.getByRole('region', { name: 'Country' })
      const canvas = page.locator('.globe-canvas')
      const look = async (n: string) => {
        await page.waitForTimeout(700)
        if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/focus-${n}-${page.viewportSize()!.width}.png` })
        return canvas.screenshot()
      }
      await findCountry(page, 'Austria')
      await card.getByRole('button', { name: 'Been', exact: true }).click()
      await look('open')
      const at = await framed(page)
      await card.getByRole('button', { name: 'Close' }).click()
      // Tapped once to frame it, then again: closing leaves no trace of the focus.
      await page.mouse.click(at.x, at.y)
      await expect(card.getByRole('heading', { name: 'Austria' })).toBeVisible()
      await page.waitForTimeout(700)
      await card.getByRole('button', { name: 'Close' }).click()
      const before = await look('closed')
      await page.mouse.click(at.x, at.y)
      await expect(card.getByRole('heading', { name: 'Austria' })).toBeVisible()
      await card.getByRole('button', { name: 'Close' }).click()
      expect((await look('closed-again')).equals(before)).toBe(true) // the focus goes when the card does
      await page.getByRole('button', { name: 'Satellite' }).click()
      await findCountry(page, 'Hungary')
      await card.getByRole('button', { name: 'Unable' }).click()
      await look('satellite')
      await noSidewaysScroll(page)
    })

    test('a country is framed clear of its card, even from close in', async ({ page }) => {
      test.slow()
      await open(page)
      const card = page.getByRole('region', { name: 'Country' })
      if (width >= 1000) await page.getByRole('button', { name: 'Map', exact: true }).click() // the flat map on one of them
      await expect(page.locator('.globe-map[data-ready=yes]')).toBeVisible({ timeout: 20_000 })
      for (const name of ['Türkiye', 'Australia', 'Chile', 'Russia']) {
        await findCountry(page, name)
        await card.getByRole('button', { name: 'Been', exact: true }).click()
        await page.waitForTimeout(500)
        if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/frame-${name}-${width}.png` })
        const box = (await card.boundingBox())!
        expect(box.height).toBeLessThan(230)
        if (width >= 1000) expect(box.x + box.width).toBeLessThan(400) // tucked into the corner
        await card.getByRole('button', { name: 'Close' }).click()
      }
      // Zoomed right in, a tap still brings the whole country into view.
      await findCountry(page, 'Austria')
      const at = await framed(page)
      await card.getByRole('button', { name: 'Close' }).click()
      await page.mouse.move(at.x, at.y)
      for (let i = 0; i < 8; i++) await page.mouse.wheel(0, -300)
      await page.waitForTimeout(500)
      await page.mouse.click(at.x, at.y)
      await expect(card.getByRole('heading', { name: 'Austria' })).toBeVisible()
      await page.waitForTimeout(500)
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/frame-Austria-${width}.png` })
    })

    test('go down a country and tick its UNESCO sites', async ({ page }) => {
      test.slow()
      await open(page)
      const shot = async (n: string) => {
        await page.waitForTimeout(400)
        if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/unesco-${n}-${page.viewportSize()!.width}.png` })
      }
      const card = page.getByRole('region', { name: 'Country' })
      await findCountry(page, 'Austria')
      await card.getByRole('button', { name: 'Been', exact: true }).click()
      await card.getByRole('button', { name: /UNESCO 0 of 4/ }).click()
      const list = page.getByRole('dialog', { name: 'UNESCO sites in Austria' })
      for (const name of ['Palace and Gardens of Schönbrunn', 'Fertö / Neusiedlersee Cultural Landscape']) {
        await list.getByRole('button', { name: `Been to ${name}` }).click()
        await expect(list.getByRole('button', { name: `Been to ${name}` })).toHaveAttribute('aria-pressed', 'true')
      }
      await shot('list')
      await noSidewaysScroll(page)
      await list.getByRole('button', { name: 'All countries' }).click()
      const all = page.getByRole('dialog', { name: 'UNESCO sites', exact: true })
      await expect(all.getByRole('button', { name: /Austria 2 of 4/ })).toBeVisible()
      await expect(all.getByRole('button', { name: /Hungary 1 of 1/ })).toBeVisible() // it crosses the border
      await all.getByRole('button', { name: /Austria/ }).click()
      await list.getByRole('button', { name: 'Hallstatt-Dachstein / Salzkammergut Cultural Landscape', exact: true }).click()
      const site = page.getByRole('region', { name: 'UNESCO site' })
      await site.getByRole('button', { name: 'Want to go' }).click()
      await expect(site.getByRole('button', { name: '✓ Want to go' })).toBeVisible()
      await shot('card')
      const at = await framed(page)
      await site.getByRole('button', { name: 'Back' }).click()
      await card.getByRole('button', { name: 'Close' }).click()
      await count(page, 'UNESCO sites', 2)
      await count(page, 'Countries', 1) // a ticked site doesn't tick its country

      // Tapping the dot of the site just looked at opens it again.
      await page.mouse.click(at.x, at.y)
      await expect(site.getByRole('heading', { name: /Hallstatt/ })).toBeVisible()
      await site.getByRole('button', { name: 'Close' }).click()

      const dot = page.getByRole('group', { name: 'Show only' }).getByRole('button', { name: 'UNESCO sites' })
      await dot.click()
      await expect(dot).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator(':text("2 of 6"):visible').first()).toBeVisible()
      await shot('dots')
      await noSidewaysScroll(page)
    })

    test('a country in focus shows its sites, and a crowded spot opens as a list', async ({ page }) => {
      test.slow()
      await open(page)
      const card = page.getByRole('region', { name: 'Country' })
      const site = page.getByRole('region', { name: 'UNESCO site', exact: true })
      const here = page.getByRole('region', { name: 'UNESCO sites here' })
      await findCountry(page, 'Austria')
      await page.waitForTimeout(700)
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/rings-${width}.png` })
      // Vienna's two are on top of each other this far out; try along the east of the country until they're hit.
      const at = await framed(page)
      const across = width >= 1000 ? 845 : 312 // how wide Austria is drawn
      search: for (let x = 0.36; x < 0.43; x += 0.02) {
        for (let y = 0.05; y < 0.14; y += 0.02) {
          await page.mouse.click(at.x + x * across, at.y - y * across)
          await page.waitForTimeout(100)
          if (await here.isVisible()) break search
          if (await site.isVisible()) await site.getByRole('button', { name: 'Back' }).click()
          if (!(await card.getByRole('heading', { name: 'Austria' }).isVisible())) {
            await card.getByRole('button', { name: 'Close' }).click()
            await findCountry(page, 'Austria')
            await page.waitForTimeout(300)
          }
        }
      }
      await expect(here.getByRole('heading', { name: '2 UNESCO sites here' })).toBeVisible()
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/rings-list-${width}.png` })
      await here.getByRole('button', { name: 'Historic Centre of Vienna' }).click()
      await expect(site.getByRole('heading', { name: 'Historic Centre of Vienna' })).toBeVisible()
      await site.getByRole('button', { name: 'Back' }).click()
      await expect(card.getByRole('heading', { name: 'Austria' })).toBeVisible()
      await noSidewaysScroll(page)
    })

    test('satellite look loads tiles, shows the credit and is remembered', async ({ page }) => {
      const seen = await open(page)
      expect(seen.tiles).toBe(0)
      await page.getByRole('button', { name: 'Satellite' }).click()
      await expect(page.getByText(/by EOX/)).toBeVisible()
      await expect.poll(() => seen.tiles).toBeGreaterThan(0)
      await page.reload()
      await expect(page.getByRole('button', { name: 'Plain map' })).toBeVisible()
    })

    test('a note gets a pin and shows on the globe', async ({ page }) => {
      await open(page)
      await page.getByRole('link', { name: 'Notes' }).click()
      const field = page.getByRole('textbox', { name: 'Add a note' })
      await field.fill('Made-up noodle bar')
      await field.press('Enter')
      await page.getByRole('button', { name: 'Made-up noodle bar' }).first().click()
      await page.getByRole('button', { name: 'Add a pin' }).click()
      const picker = page.getByRole('dialog', { name: 'Drop a pin' })
      await expect(picker.locator('[data-ready=yes]')).toBeVisible({ timeout: 20_000 })
      await tapMiddle(page)
      await picker.getByRole('button', { name: 'Use this pin' }).click()
      const editor = page.getByRole('dialog', { name: 'Edit note' })
      await expect(editor.getByLabel('Place')).toHaveValue('Madeupton')
      await editor.getByRole('button', { name: 'Done' }).first().click()

      await page.getByRole('link', { name: 'Globe' }).click()
      await expect(page.locator('[data-ready=yes]')).toBeVisible({ timeout: 20_000 })
      await tapMiddle(page) // to the continent
      await page.waitForTimeout(500)
      await findCountry(page, 'Australia')
      await page.getByRole('region', { name: 'Country' }).getByRole('button', { name: /Notes 1/ }).click()
      await page.getByRole('region', { name: 'Country' }).getByRole('button', { name: /Made-up noodle bar/ }).click()
      await expect(page.getByRole('dialog', { name: 'Edit note' })).toBeVisible()
      await page.getByRole('button', { name: 'Close' }).click()
      await expect(page.getByRole('button', { name: 'Globe', exact: true })).toBeVisible()
    })
  })
}
