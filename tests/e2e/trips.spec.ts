import { test, expect, type Page } from '@playwright/test'

// Runs without a database, so everything lives in memory. All data is made up.
const noSidewaysScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

for (const [name, width, height, scheme] of [
  ['phone', 390, 844, 'dark'],
  ['desktop', 1280, 800, 'light'],
] as const) {
  test.describe(`trips ${name}`, () => {
    test.use({ viewport: { width, height }, colorScheme: scheme, reducedMotion: 'reduce' })
    const shot = async (page: Page, n: string) => {
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/trip-${n}-${width}.png` })
    }

    test('make a trip from my places, see its route, change it, delete it', async ({ page }) => {
      test.slow()
      await page.goto('./#/globe')
      await expect(page.locator('.globe-map[data-ready=yes]')).toBeVisible({ timeout: 20_000 })
      await expect(page.getByRole('button', { name: 'My trips' })).toHaveCount(0) // no dot until there's a trip

      // Two places from before: one with the year already typed.
      await page.getByRole('button', { name: '+ Add', exact: true }).click()
      const add = page.getByRole('dialog', { name: 'Add a country, city or place' })
      for (const [q, pick, years] of [['graz', 'Graz Austria', '2015, 2017'], ['brno', 'Brno Czechia', '']]) {
        await add.getByRole('searchbox').fill(q)
        await add.getByRole('button', { name: pick, exact: true }).click()
        const adding = page.getByRole('dialog', { name: 'Add a place', exact: true })
        await adding.getByLabel('Years').fill(years)
        await adding.getByRole('button', { name: 'Save' }).first().click()
      }
      await add.getByRole('button', { name: 'Close' }).click()

      await page.getByRole('link', { name: 'Trips' }).click()
      await expect(page.getByText('No trips yet.')).toBeVisible()
      await page.getByRole('button', { name: '+ New trip' }).click()
      const edit = page.getByRole('dialog', { name: 'New trip' })
      const mine = edit.getByRole('list', { name: 'My places' })
      await edit.getByRole('button', { name: 'Save' }).first().click()
      await expect(edit.getByText('Give the trip a name first.')).toBeVisible()
      await edit.getByLabel('Name', { exact: true }).fill('Made-up loop')
      await edit.getByLabel('When').fill('14 mar 2017')
      await expect(mine.getByRole('button').first()).toContainText('Graz Austria · there around then')
      await mine.getByRole('button', { name: /Brno/ }).click()
      await mine.getByRole('button', { name: /Graz/ }).click()
      await expect(edit.getByText('uses your 2017 visit')).toBeVisible()
      await edit.getByRole('button', { name: 'Move Graz up' }).click()
      await edit.getByRole('button', { name: '+ Somewhere new' }).click()
      const somewhere = page.getByRole('dialog', { name: 'Add a place' })
      await somewhere.getByRole('searchbox').fill('budapest')
      await somewhere.getByRole('button', { name: 'Budapest Hungary', exact: true }).click()
      await mine.getByRole('button', { name: /Graz/ }).click() // back where it started
      await expect(edit.getByRole('list', { name: 'Route' }).getByRole('listitem')).toHaveText([/1Graz/, /2Brno/, /3Budapest/, /4Graz/])
      await shot(page, 'edit')
      await edit.getByLabel('Who with').first().fill('Maya, Tom')
      await edit.getByLabel('And how many others?').fill('11')
      await edit.getByLabel('What was it for?').fill('a made-up wedding')
      await noSidewaysScroll(page)
      await edit.getByRole('button', { name: 'Save' }).first().click()

      // The trip itself: route, people, stops.
      await expect(page.getByRole('heading', { name: 'Made-up loop' })).toBeVisible()
      await expect(page.getByText('14 Mar 17 · 3 countries · a made-up wedding')).toBeVisible()
      await expect(page.getByRole('list', { name: 'Who was there' }).getByRole('listitem')).toHaveText(['Maya', 'Tom', '+ 11 others'])
      await expect(page.locator('.trip-map .globe-map[data-ready=yes]')).toBeVisible({ timeout: 20_000 })
      await page.waitForTimeout(600)
      await shot(page, 'page')
      await noSidewaysScroll(page)

      // A stop can have a story of its own.
      await page.getByRole('list', { name: 'Stops' }).getByRole('button', { name: /Brno/ }).click()
      const visit = page.getByRole('dialog', { name: 'Edit visit' })
      await expect(visit.getByText('Same as the trip: 14 March 2017.')).toBeVisible()
      await visit.getByLabel('Note').fill('Made-up story about a tram.')
      await visit.getByRole('button', { name: 'Save' }).first().click()
      await expect(page.getByText('Made-up story about a tram.')).toBeVisible()

      await page.getByRole('button', { name: /All trips/ }).click()
      await expect(page.getByRole('region', { name: '2017' }).getByRole('button', { name: /Made-up loop.*14 Mar 17 · 3 places.*Maya, Tom and 11 others/ })).toBeVisible()
      await shot(page, 'list')
      await noSidewaysScroll(page)

      // On the globe: the yellow dot shows it, and the place knows its trip.
      await page.getByRole('link', { name: 'Globe' }).click()
      await expect(page.locator('.globe-map[data-ready=yes]')).toBeVisible({ timeout: 20_000 })
      await page.getByRole('button', { name: '+ Add', exact: true }).click()
      await add.getByRole('searchbox').fill('graz')
      await add.getByRole('button', { name: /Graz.*already added/ }).click()
      const place = page.getByRole('dialog', { name: 'Graz' })
      await expect(place.getByText('been twice')).toBeVisible() // 2015 and the loop, not four times
      await expect(place.getByRole('button', { name: /Latest visit\s*Mar 17\s*Maya, Tom and 11 others/ })).toBeVisible()
      await expect(place.getByRole('button', { name: 'Previous visits 1' })).toBeVisible()
      await shot(page, 'place')
      await place.getByRole('button', { name: 'Close' }).click()
      await page.getByRole('button', { name: 'My trips' }).click()
      expect((await page.locator('.globe-canvas').boundingBox())!.width).toBe(width) // the globe has the whole width
      await page.waitForTimeout(500)
      await shot(page, 'globe')

      // Tapping the yellow line opens the trip.
      const png = (await page.locator('.globe-canvas').screenshot()).toString('base64')
      const y = await page.evaluate(async (data) => {
        const img = new Image()
        img.src = `data:image/png;base64,${data}`
        await img.decode()
        const c = document.createElement('canvas')
        c.width = img.width
        c.height = img.height
        const g = c.getContext('2d')!
        g.drawImage(img, 0, 0)
        const column = g.getImageData(Math.round(img.width / 2), 0, 1, img.height).data
        for (let i = 200; i < img.height; i++) if (Math.abs(column[i * 4] - 255) + Math.abs(column[i * 4 + 1] - 216) + Math.abs(column[i * 4 + 2] - 77) < 40) return i
        return -1
      }, png)
      expect(y).toBeGreaterThan(0)
      const map = (await page.locator('.globe-canvas').boundingBox())!
      await page.mouse.click(map.x + width / 2, map.y + y)
      await expect(page.getByRole('heading', { name: 'Made-up loop' })).toBeVisible()
      await page.getByRole('button', { name: 'Edit trip' }).click()
      const again = page.getByRole('dialog', { name: 'Edit trip' })
      await again.getByRole('button', { name: 'Take Budapest off' }).click()
      await again.getByRole('button', { name: 'Back' }).click()
      await expect(again.getByText('Leave without saving this trip?')).toBeVisible()
      await again.getByRole('button', { name: 'Keep going' }).click()
      await again.getByRole('button', { name: 'Save' }).first().click()
      await expect(page.getByRole('list', { name: 'Stops' }).getByRole('listitem')).toHaveText([/1Graz/, /2Brno/, /3Graz/])
      await page.getByRole('button', { name: 'Edit trip' }).click()
      await again.getByRole('button', { name: 'Delete' }).click()
      await again.getByRole('button', { name: 'Delete trip' }).click()
      await expect(page.getByText('No trips yet.')).toBeVisible()
    })
  })
}
