import { test, expect, type Page } from '@playwright/test'

// Runs without a database, so notes live in memory. All test data is made up.
const sizes = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1280, height: 800 },
]

async function noSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
}

async function lastNoteClearOfBar(page: Page) {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const row = (await page.locator('.note-row').last().boundingBox())!
  const bar = (await page.locator('.quick-add').boundingBox())!
  expect(row.y).toBeGreaterThanOrEqual(0)
  expect(row.y + row.height).toBeLessThanOrEqual(bar.y)
}

for (const size of sizes) {
  for (const scheme of ['light', 'dark'] as const) {
    test.describe(`notes ${size.name} ${scheme}`, () => {
      test.use({ viewport: { width: size.width, height: size.height }, colorScheme: scheme })

      test('add, edit, star, filter and search', async ({ page }) => {
        await page.goto('./#/notes')
        const field = page.getByRole('textbox', { name: 'Add a note' })
        for (const title of ['Made-up noodle bar', 'Pretend kayak trip', 'Invented lookout']) {
          await field.fill(title)
          await field.press('Enter')
          await expect(field).toHaveValue('')
          await expect(field).toBeFocused()
        }
        await expect(page.locator('.note-row')).toHaveCount(3)
        await noSidewaysScroll(page)

        await page.getByRole('button', { name: 'Made-up noodle bar', exact: false }).first().click()
        const editor = page.getByRole('dialog', { name: 'Edit note' })
        await editor.getByRole('group', { name: 'Kind' }).getByRole('button', { name: 'Restaurant' }).click()
        await editor.getByRole('button', { name: 'No country' }).click()
        const picker = page.getByRole('dialog', { name: 'Choose a country' })
        await picker.getByRole('searchbox', { name: 'Search countries' }).fill('viet')
        await picker.getByRole('button', { name: 'Vietnam' }).click()
        await editor.getByLabel('Tags').fill('food, cheap')
        await noSidewaysScroll(page)
        await editor.getByRole('button', { name: 'Done' }).first().click()
        await expect(editor).toBeHidden()

        await page.getByRole('button', { name: 'Star Made-up noodle bar' }).click()
        const starred = page.getByRole('region', { name: 'Starred' })
        await expect(starred.getByText('Made-up noodle bar')).toBeVisible()
        await expect(starred.getByText('Vietnam')).toBeVisible()
        await lastNoteClearOfBar(page)

        const filters = page.getByRole('group', { name: 'Filter notes' })
        await filters.getByRole('button', { name: 'Restaurants' }).click()
        await expect(page.locator('.note-row')).toHaveCount(1)
        await expect(page.locator('.note-row')).toContainText('Made-up noodle bar')
        await filters.getByRole('button', { name: 'All' }).click()

        await page.getByRole('searchbox', { name: 'Search notes' }).fill('cheap')
        await expect(page.locator('.note-row')).toHaveCount(1)
        await expect(page.locator('.note-row')).toContainText('Made-up noodle bar')
        await noSidewaysScroll(page)
      })

      test('a long list ends above the quick add bar; offline adds wait', async ({ page, context }) => {
        await page.goto('./#/notes')
        const field = page.getByRole('textbox', { name: 'Add a note' })
        for (let i = 1; i <= 12; i++) {
          await field.fill(`Imaginary stop ${i} ${'with a long name '.repeat(i === 1 ? 12 : 0)}`)
          await field.press('Enter')
        }
        await expect(page.locator('.note-row')).toHaveCount(12)
        await lastNoteClearOfBar(page)
        await noSidewaysScroll(page)

        await context.setOffline(true)
        await field.fill('Made-up offline idea')
        await field.press('Enter')
        await expect(page.getByText('1 waiting to send')).toBeVisible()
        await expect(page.getByRole('button', { name: 'Star Made-up offline idea' })).toBeDisabled()
        await page.getByRole('button', { name: 'Made-up offline idea', exact: false }).first().click()
        await expect(page.getByText("You're offline. Editing needs a connection.")).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(page.getByRole('dialog')).toBeHidden()
      })
    })
  }
}
