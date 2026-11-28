import { defineConfig } from '@playwright/test'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// If the browser Playwright expects is missing, fall back to a Chromium found
// under PLAYWRIGHT_BROWSERS_PATH (or /opt/pw-browsers).
function findChromium(): string | undefined {
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? '/opt/pw-browsers'
  if (!existsSync(root)) return undefined
  for (const dir of readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) {
    const exe = join(root, dir, 'chrome-linux64', 'chrome')
    if (existsSync(exe)) return exe
  }
  return undefined
}
const executablePath = process.env.CI ? undefined : findChromium()

export default defineConfig({
  testDir: 'tests/e2e',
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173/travel-planner/',
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/travel-planner/',
    reuseExistingServer: false,
    timeout: 180_000,
  },
})
