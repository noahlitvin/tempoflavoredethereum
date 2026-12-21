import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const origin = process.env.EXPLORER_URL || 'http://127.0.0.1:5193'
const dest = process.env.OUT || 'docs/screenshots/loading'
await mkdir(dest, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const contact = await browser.newPage()
async function run(name, width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    colorScheme: width < 500 ? 'dark' : 'light',
    reducedMotion: 'reduce',
  })
  const shots = []
  let failRefresh = false
  if (name === 'tokens') await page.clock.install()
  const pending = new Map()
  const gate = (pattern) => {
    const barrier = Promise.withResolvers()
    pending.set(pattern, barrier)
    return () => {
      pending.delete(pattern)
      barrier.resolve()
    }
  }
  await page.route('**/{api,data}/**', async (route) => {
    for (const [pattern, barrier] of pending) if (pattern.test(route.request().url())) await barrier.promise
    if (failRefresh && route.request().url().endsWith('/data/tokens.json')) {
      failRefresh = false
      return route.fulfill({ status: 503, json: { error: 'Simulated failure' } })
    }
    await route.continue()
  })
  const table = page.locator('table').first()
  const rows = table.locator('tbody tr:not(.table-ghost)')
  const ghosts = table.locator('tr.table-ghost')
  async function frame(label) {
    await page.evaluate(() => document.fonts.ready)
    const coords = await table.evaluate((t) =>
      Array.from(t.querySelectorAll('th')).map((h) => Math.round(h.getBoundingClientRect().x)),
    )
    console.log(name, width, label, coords.join(','), await rows.count(), await ghosts.count())
    shots.push({ label, img: (await page.screenshot({ animations: 'disabled' })).toString('base64') })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    return coords
  }
  try {
    const start = gate(/\/(api\/recent|data\/(markets-|tokens\.json))/)
    const stats = gate(/token-stats/)
    const fill = gate(/height=/)
    await page.goto(origin + '/' + name, { waitUntil: 'domcontentloaded' })
    await ghosts.first().waitFor()
    const initial = await frame('Waiting for data')
    const filling = name === 'blocks' && page.waitForRequest('**/api/recent?height=*')
    start()
    if (filling) {
      await filling
      assert.equal(await rows.count(), 0)
      assert.deepEqual(await frame('Filling viewport'), initial)
      fill()
      await rows.nth(19).waitFor()
    } else await rows.first().waitFor()
    if (name === 'tokens') {
      assert.deepEqual(await frame('Prices ready'), initial)
      stats()
      await rows.first().locator('td').last().filter({ hasText: /\$/ }).waitFor()
    }
    await page.waitForFunction(() =>
      [...document.querySelectorAll('tbody img')].slice(0, 10).every((img) => img.complete),
    )
    const ready = await frame('Rows ready')
    if (name === 'tokens') {
      const refresh = gate(/\/data\/tokens\.json$/)
      failRefresh = true
      const requested = page.waitForRequest('**/data/tokens.json')
      await page.clock.fastForward(3601000)
      await requested
      assert.deepEqual(await frame('Background refresh'), initial)
      const first = await rows.first().innerText()
      refresh()
      await page.locator('.refresh-notice').waitFor()
      assert.deepEqual(await frame('Refresh interrupted'), initial)
      const retry = gate(/\/data\/tokens\.json$/)
      await page.getByRole('button', { name: 'Retry' }).click()
      assert.equal(await rows.first().innerText(), first)
      assert.equal(await ghosts.count(), 0)
      const response = page.waitForResponse('**/data/tokens.json')
      retry()
      assert.ok((await response).ok())
      await page.locator('.refresh-notice').waitFor({ state: 'detached' })
      assert.deepEqual(await frame('Retry succeeded'), initial)
    } else if (name === 'protocols') {
      const filter = gate(/markets/)
      await page.locator('.stage-control > button').click()
      await page.locator('#stage-options button').filter({ hasText: 'Stage 1 or higher' }).click()
      await ghosts.first().waitFor()
      const filtering = await frame('Filtering L2s')
      filter()
      await rows.first().waitFor()
      assert.deepEqual(await frame('Filter ready'), filtering)
    } else {
      const more = gate(/height=|activity\//)
      const before = await rows.count()
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
      await ghosts.first().waitFor()
      await frame('Fetching older rows')
      await page.evaluate(() => scrollBy(0, 180))
      const anchor = await rows.first().boundingBox()
      await frame('Scrolled into placeholders')
      more()
      await rows.nth(before).waitFor()
      await frame('Older rows ready')
      assert.equal((await rows.first().boundingBox()).y, anchor.y)
    }
    const columns = width < 500 ? shots.length : shots.length === 4 ? 2 : 3
    await contact.setViewportSize({
      width: width < 500 ? width * columns : 600 * columns,
      height:
        width < 500
          ? height + 36
          : Math.ceil(shots.length / columns) * (Math.round((height * 600) / width) + 36),
    })
    await contact.evaluate(
      async ({ shots, w }) => {
        document.body.style = 'margin:0;display:flex;flex-wrap:wrap;background:#e9e9ed'
        document.body.replaceChildren()
        for (const { label, img } of shots) {
          const section = document.createElement('section')
          section.style = 'font:500 14px/36px system-ui;color:#32343a;text-align:center'
          section.textContent = label
          const image = new Image()
          image.src = 'data:image/png;base64,' + img
          await image.decode()
          image.style = 'display:block;width:' + w + 'px'
          section.append(image)
          document.body.append(section)
        }
      },
      { shots, w: width < 500 ? width : 600 },
    )
    await contact.screenshot({ path: dest + '/' + name + (width < 500 ? '-mobile' : '') + '.png' })
    assert.deepEqual(ready, initial)
  } finally {
    for (const barrier of pending.values()) barrier.resolve()
    await page.close()
  }
}
try {
  for (const name of ['tokens', 'protocols', 'activity', 'blocks']) {
    await run(name, 1280, 800)
    await run(name, 390, 844)
  }
} finally {
  await browser.close()
}
