import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const origin = process.env.EXPLORER_URL || 'http://127.0.0.1:5193'
const usdc = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
const desktop = { width: 1440, height: 1000 }
const screens = [
  desktop,
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 320, height: 568 },
]
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({
  viewport: desktop,
  isMobile: true,
  hasTouch: true,
  colorScheme: 'light',
})
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.setDefaultTimeout(30000)

async function open(path) {
  await page.setViewportSize(desktop)
  await page.goto(new URL(path, origin).href, { waitUntil: 'domcontentloaded' })
}

// Tables and tab rails may scroll inside their panels. The page and individual fields must fit.
async function inspect(name, ready) {
  await page.locator(ready).first().waitFor()
  await page
    .locator('.page .value-ghost, .contract-result[aria-busy=true]')
    .first()
    .waitFor({ state: 'detached' })
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(() => window.scrollTo(0, 0))
  for (const screen of screens) {
    await page.setViewportSize(screen)
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    const issues = await page.evaluate((width) => {
      const problems = []
      const root = document.documentElement
      if (innerWidth !== width || root.scrollWidth > root.clientWidth) problems.push('page overflow')
      const split = document.querySelector('.split')
      if (split) {
        const [a, b] = Array.from(split.children, (child) => child.getBoundingClientRect())
        if (width < 1024 ? b.top < a.bottom : b.left < a.right) problems.push('detail layout')
      }
      for (const el of document.querySelectorAll('.details > div, .contract-method, .detail-tabs')) {
        if (el.matches('.detail-tabs')) {
          const active = el.querySelector('.active').getBoundingClientRect()
          const rail = el.getBoundingClientRect()
          if (active.left < rail.left || active.right > rail.right || rail.height > 44) problems.push('tabs')
        } else if (el.scrollWidth > el.clientWidth + 1) problems.push(el.innerText.slice(0, 48))
      }
      return problems
    }, screen.width)
    assert.deepEqual(issues, [], name + ' at ' + screen.width + 'px: ' + issues.join(', '))
    if (screen.width === 390) {
      if (name === 'interact') {
        // Show the selected tab and live getters below the sticky header.
        await page
          .locator('.detail-tabs')
          .evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 76))
      }
      await page.waitForFunction(() =>
        Array.from(document.querySelectorAll('.page img'))
          .filter((img) => {
            const r = img.getBoundingClientRect()
            return r.width > 0 && r.top < innerHeight && r.bottom > 0 && r.left < innerWidth
          })
          .every((img) => img.complete),
      )
      await page.screenshot({ path: 'docs/screenshots/' + name + '-mobile.png', animations: 'disabled' })
      console.log(name, page.url())
    }
  }
}

// Tap the padding, outside the text link. The inline address must retain its own destination.
async function tapRow(table, route) {
  const pause = page.getByRole('button', { name: 'Pause', exact: true })
  if (await pause.isVisible()) {
    await pause.tap()
    await page.getByRole('button', { name: 'Continue', exact: true }).waitFor()
  }
  const rows = page.locator(table + ' tbody tr:not(.table-ghost)')
  const row =
    table === '.chain-blocks'
      ? rows.filter({ has: page.locator('.chain-count').filter({ hasText: /[1-9]/ }) }).first()
      : rows.first()
  await row.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'start' }))
  const { href, peer } = await row.evaluate((el) => {
    const cell = el.cells[0]
    const address = el.querySelector('.address-link')
    const box = address?.getBoundingClientRect()
    return {
      href: cell.querySelector('a').href,
      peer: !address || document.elementFromPoint(box.left + 6, box.top + 6)?.closest('a') === address,
    }
  })
  assert.ok(peer, table + ' address link obstructed')
  assert.ok(new URL(href).pathname.startsWith('/' + route + '/'))
  await row.tap({ position: { x: 4, y: 4 } })
  await page.waitForURL(href)
}

try {
  await mkdir('docs/screenshots', { recursive: true })
  await open('/activity')
  await inspect('activity', '.chain-activity tbody a')
  await tapRow('.chain-activity', 'tx')
  await page.locator('.chain-tabs .chain-action').waitFor()

  await open('/blocks')
  await inspect('blocks', '.chain-blocks tbody a')
  await tapRow('.chain-blocks', 'block')
  await inspect('block', '.block-transactions tbody a')
  await tapRow('.block-transactions', 'tx')
  await inspect('tx', '.chain-tabs .chain-action')
  for (const name of ['Raw', 'Receipt', 'Gas', 'Events', 'Overview']) {
    const tab = page.locator('.detail-tabs button').filter({ hasText: name })
    await tab.tap()
    await page.locator('.detail-tabs .active').filter({ hasText: name }).waitFor()
    assert.ok(
      await tab.evaluate((el) => {
        const rail = el.parentElement.getBoundingClientRect()
        const rect = el.getBoundingClientRect()
        return (
          rect.left >= rail.left &&
          rect.right <= rail.right &&
          document.documentElement.scrollWidth <= innerWidth
        )
      }),
      name + ' tab',
    )
  }

  await open('/address/' + usdc)
  await inspect('address', '.indexed-history tbody a')
  const tokenLink = page.getByRole('link', { name: 'Check ERC-20 details' })
  assert.ok((await tokenLink.boundingBox()).x > (await page.locator('.detail-tabs').boundingBox()).x)
  await tokenLink.tap()
  await page.waitForURL(origin + '/token/' + usdc)
  await page.setViewportSize(desktop)
  await inspect('token', '.token-table tbody a')
  // On short phones the tab rail can sit behind the fixed search bar.
  const balance = page.getByRole('button', { name: 'Balance', exact: true })
  await balance.evaluate((tab) => tab.scrollIntoView({ block: 'center', inline: 'center' }))
  await balance.tap()
  await inspect('token-balance', '.token-balance input')
  const query = page.getByRole('button', { name: 'Read balance' })
  const owner = page.locator('#token-owner')
  const input = await owner.boundingBox()
  const button = await query.boundingBox()
  assert.ok(button.x >= input.x + input.width && Math.abs(input.y - button.y) < 5)
  await owner.fill(usdc)
  await query.tap()
  await page.locator('.token-balance p').filter({ hasText: 'USDC' }).waitFor()
  const interact = page.getByRole('button', { name: 'Interact', exact: true })
  await interact.evaluate((tab) => tab.scrollIntoView({ block: 'center', inline: 'center' }))
  await interact.tap()
  await inspect('interact', '.contract-result[aria-busy=false]')
  // The deposit contract does not implement ERC-20 metadata.
  await open('/token/0x00000000219ab540356cbb839cbe05303d7705fa')
  await page.locator('.token-details .details[aria-busy=false]').waitFor()
  const fields = await page.locator('.token-details dd').allInnerTexts()
  assert.equal(fields.filter((text) => text.trim() === '—').length, 8)
  assert.equal(await page.getByText(/No ERC-20 metadata|Price unavailable/).count(), 0)
  await page.locator('.token-table[aria-busy=false]').waitFor()
  await page.screenshot({ path: 'docs/screenshots/token-missing.png', animations: 'disabled' })
  await open('/tokens')
  await inspect('tokens', 'table[aria-label=Tokens] tbody a')
  await open('/protocols')
  await inspect('protocols', 'table[aria-label=Protocols] tbody a')
  assert.deepEqual(errors, [])
} catch (error) {
  console.error(page.url(), page.viewportSize(), errors)
  throw error
} finally {
  await browser.close()
}
