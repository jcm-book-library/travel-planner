import { test, expect } from '@playwright/test'

const tabs = ['Globe', 'Notes', 'Trips', 'Insights']
const sizes = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1280, height: 800 },
]

for (const size of sizes) {
  for (const scheme of ['light', 'dark'] as const) {
    test.describe(`${size.name} ${scheme}`, () => {
      test.use({ viewport: { width: size.width, height: size.height }, colorScheme: scheme })

      test('opens on Globe with the not-connected banner', async ({ page }) => {
        await page.goto('./')
        await expect(page.getByRole('button', { name: 'Globe', exact: true })).toBeVisible()
        await expect(page.getByText('Not connected to the database yet.')).toBeVisible()
      })

      test('all four tabs navigate', async ({ page }) => {
        await page.goto('./')
        const nav = page.getByRole('navigation', { name: 'Main' })
        for (const tab of tabs) {
          await nav.getByRole('link', { name: tab }).click()
          await expect(page.getByRole('heading', { level: 1, name: tab })).toBeVisible()
          await expect(nav.getByRole('link', { name: tab })).toHaveAttribute('aria-current', 'page')
        }
      })

      test('no sideways scroll and nav does not cover the last line', async ({ page }) => {
        await page.goto('./')
        const nav = page.getByRole('navigation', { name: 'Main' })
        for (const tab of tabs) {
          await nav.getByRole('link', { name: tab }).click()
          await expect(page.getByRole('heading', { level: 1, name: tab })).toBeVisible()
          const noScroll = await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          )
          expect(noScroll).toBe(true)
          // Scroll to the bottom, then the page's last element must sit above the nav.
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
          const last = await page.evaluate(() => {
            const els = Array.from(document.querySelectorAll('main .page > *'))
            return els[els.length - 1].getBoundingClientRect().bottom
          })
          const navTop = (await nav.boundingBox())!.y
          expect(last).toBeLessThanOrEqual(navTop)
        }
      })
    })
  }
}
