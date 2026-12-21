import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const origin = process.env.EXPLORER_URL || 'http://127.0.0.1:5193'
const browser = await chromium.launch({ channel: 'chrome' })
const hash = (id) => '0x' + id.toString(16).padStart(64, '0')

// Fixed page sizes keep the stagger check independent of mainnet traffic.
async function feed(route) {
  const url = new URL(route.request().url())
  const height = Number(url.searchParams.get('height') ?? 25000000)
  const offset = Number(url.pathname.split('/')[4] ?? 0)
  const timestamp = '0x65000000'
  const blocks = Array.from({ length: 10 }, (_, i) => ({
    hash: hash(height - i),
    parentHash: hash(height - i - 1),
    number: height - i,
    transactionCount: 100,
    timestamp,
  }))
  const transactions = Array.from({ length: 20 }, (_, i) => ({
    hash: hash(offset + i),
    transactionIndex: offset + i,
    blockHash: blocks[0].hash,
    from: hash(i).slice(0, 42),
    to: null,
    timestamp,
  }))
  await route.fulfill({ json: { blocks, transactions } })
}

try {
  // A short viewport stops automatic filling before the first scroll.
  const page = await browser.newPage({ viewport: { width: 1280, height: 400 } })
  await page.route('**/api/recent*', feed)
  await page.route('**/api/activity/**', feed)
  await page.addInitScript(() => {
    window.arrivals = []
    document.addEventListener('animationstart', ({ target, animationName }) => {
      if (animationName !== 'feed-arrive') return
      const { animationDelay, animationDuration } = getComputedStyle(target)
      window.arrivals.push([target.sectionRowIndex, parseFloat(animationDelay) * 1000, animationDuration])
    })
  })
  const rows = page.locator('tbody tr:not(.table-ghost)')
  for (const [name, size] of [['activity', 20], ['blocks', 10]]) {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto(origin + '/' + name)
    const expected = []
    for (let batch = 0; batch < 3; batch++) {
      if (batch) await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
      for (let i = 0; i < size; i++) expected.push([batch * size + i, Math.min(i, 10) * 12, '0.38s'])
      await rows.nth(expected.length - 1).waitFor()
      await rows.evaluateAll((items) =>
        Promise.all(items.flatMap((row) => row.getAnimations().map((animation) => animation.finished))),
      )
      const actual = await page.evaluate(() => window.arrivals)
      assert.deepEqual(actual.sort((a, b) => a[0] - b[0]), expected, name + ' batch ' + batch)
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
    await rows.nth(size * 4 - 1).waitFor()
    assert.equal(await rows.last().evaluate((row) => getComputedStyle(row).animationName), 'none')
    console.log(name, 'initial rows, two appended batches and reduced motion passed')
  }

  // A tall screen needs three RPC pages. All should share one initial stagger.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1440, height: 1200 })
  await page.goto(origin + '/blocks')
  await rows.nth(29).waitFor()
  assert.deepEqual(
    await rows.evaluateAll((items) => items.map((row) => getComputedStyle(row).animationDelay)),
    Array.from({ length: 30 }, (_, i) => (Math.min(i, 10) * 12) / 1000 + 's'),
  )
  console.log('blocks initial viewport filled in one pass')
} finally {
  await browser.close()
}
