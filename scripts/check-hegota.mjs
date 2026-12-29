import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'

const base = process.env.EXPLORER_URL || 'http://127.0.0.1:5193'
const out = process.env.HEGOTA_OUT
if (out) await mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1280, height: 840 }, reducedMotion: 'reduce' })
const errors = []
page.on('pageerror', error => errors.push(error.message))
const toggle = page.getByRole('switch', { name: 'Hegotá' })
const network = () => new URL(page.url()).searchParams.get('network')
const rows = page.locator('.chain-activity tbody tr:not(.table-ghost)')
async function capture(name) {
  await page.evaluate(() => document.fonts.ready)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name)
  if (out) await page.screenshot({ path: out + '/' + name + '.png' })
}
async function size(width) {
  await page.setViewportSize({ width, height: 840 })
}

try {
  await page.goto(base + '/activity?network=hegota-devnet-1')
  await page.waitForURL(base + '/activity?network=hegota')
  await page.goto(base + '/blocks')
  await toggle.click()
  await page.locator('.chain-blocks tbody tr:not(.table-ghost)').first().waitFor()
  assert.equal(network(), 'hegota')
  await capture('blocks')
  for (const width of [320, 375, 1280]) {
    await size(width)
    const hegota = await toggle.boundingBox()
    const right = await page.locator('.feed-controls .chain-controls').boundingBox()
    const heading = await page.locator('.feed-heading').boundingBox()
    assert.ok(hegota.x + hegota.width < right.x)
    assert.ok(Math.abs(right.x + right.width - heading.x - heading.width) < 2 && heading.height <= 36)
  }
  await toggle.click()
  await page.waitForURL(base + '/blocks')
  await page.goto(base + '/activity')
  assert.equal(await toggle.isChecked(), false)
  await toggle.click()
  const sequence = page.locator('.hegota-activity .frame-sequence').first()
  await sequence.waitFor()
  const devnet = network()
  assert.equal(devnet, 'hegota')
  assert.ok(await toggle.isChecked())
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  assert.deepEqual(await page.locator('.hegota-activity th').allTextContents(), ['Hash', 'Sender', 'Paymaster', 'Frames', 'Time'])
  assert.equal(await page.locator('.hegota-activity .frame-count, .frame-sequence .lucide-chevron-right').count(), 0)
  assert.doesNotMatch(await sequence.innerText(), /[a-z0-9]/i)
  await sequence.scrollIntoViewIfNeeded()
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
  await sequence.locator('svg').first().hover()
  const tooltip = page.getByRole('tooltip')
  await tooltip.locator('strong').waitFor()
  const total = await tooltip.locator('strong').innerText()
  const types = tooltip.locator('li')
  assert.match(total, /^\d+ FRAMES?$/)
  assert.equal(await types.count(), parseInt(total, 10))
  const iconClasses = icons => icons.evaluateAll(nodes => nodes.map(icon => icon.getAttribute('class')))
  assert.deepEqual(await iconClasses(types.locator('svg')), await iconClasses(sequence.locator('svg')))
  assert.ok(!(await types.allTextContents()).includes('Sender'))
  assert.equal(await types.first().evaluate(item => getComputedStyle(item).textAlign), 'left')
  await page.keyboard.press('Escape')
  await capture('activity')
  await size(390)
  await capture('activity-mobile')
  await size(320)
  await capture('activity-small')
  await size(1280)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await rows.nth(20).waitFor()
  const hashes = await rows.locator('td:first-child a').evaluateAll(a => a.map(el => el.href))
  assert.equal(new Set(hashes).size, hashes.length)
  assert.ok(hashes.every(href => new URL(href).searchParams.get('network') === devnet))
  await sequence.click()
  await page.locator('.frame-summary').first().waitFor()
  assert.equal(network(), devnet)
  console.log('Latest frame transaction', page.url())
  await page.locator('.frame-summary').first().click()
  await page.locator('.frame-details').waitFor()
  await capture('latest')
  await page.getByRole('button', { name: 'Gas', exact: true }).click()
  assert.equal(network(), devnet)
  await page.locator('.frame-gas li').first().waitFor()
  await capture('gas')
  await page.locator('.details a[href^="/block/"]').first().click()
  await page.locator('.block-transactions .frame-action').first().waitFor()
  assert.equal(network(), devnet)
  await capture('block')
  const filter = page.locator('.frame-filter')
  if (await filter.count()) {
    await filter.click()
    assert.equal(await page.locator('.block-transactions tbody tr:not(:has(.frame-action))').count(), 0)
    await filter.click()
  }
  await page.locator('.frame-action .address-link').first().click()
  await page.locator('.details .value-ghost').first().waitFor({ state: 'detached' })
  assert.equal(network(), devnet)
  await page.getByRole('link', { name: 'View network activity' }).click()
  assert.equal(network(), devnet)
  await toggle.click()
  await page.locator('.chain-activity:not(.hegota-activity)').waitFor()
  await rows.first().waitFor()
  assert.equal(network(), null)
  assert.equal(await toggle.isChecked(), false)

  // Optional live examples from the first devnet, while its RPC is available.
  if (process.env.HEGOTA_EXAMPLES) {
    const sponsored = '0xb7491d89960a4f56e561ee715925830893c1d25bfcf6b06af80d64c46567bd9f'
    const failed = '0x5f676d00c5784a74b348ccc32bfb8df0f0188d79edbec473de4d3ed34dd2f1b4'
    await page.goto(base + '/tx/' + sponsored + '?network=hegota-devnet-0')
    await page.locator('.frame-summary').nth(5).waitFor()
    const accounts = page.locator('.tx-accounts')
    assert.deepEqual(await accounts.locator('dt').allTextContents(), ['Sender', 'Paymaster'])
    await accounts.locator('a').nth(1).waitFor()
    const parties = await accounts.locator('a').evaluateAll(links => links.map(link => link.href))
    assert.notEqual(parties[0], parties[1])
    await capture('sponsored')
    await page.getByRole('button', { name: 'Gas', exact: true }).click()
    await page.locator('.frame-gas li').nth(5).waitFor()
    await capture('sponsored-gas')
    await page.getByRole('search').locator('input').fill(failed)
    await page.locator('.suggestions button').first().click()
    await page.getByText('Rolled back', { exact: true }).waitFor()
    assert.equal(network(), 'hegota')
    assert.deepEqual(await page.locator('.frame-status').allTextContents(),
      ['Success', 'Success', 'Rolled back', 'Failed', 'Skipped'])
    await page.locator('.details time').waitFor()
    await capture('batch')
    await page.locator('.frame-summary').nth(2).click()
    await capture('expanded')
    for (const width of [1024, 720, 390, 320]) {
      await size(width)
      await page.locator('.frame-mode').first().scrollIntoViewIfNeeded()
      await capture('batch-' + width)
      await page.getByText('Expand all').click()
      assert.equal(await page.locator('.frame-details').count(), 5)
      await capture('expanded-' + width)
      await page.getByText('Collapse all').click()
    }
  }
  // Simulate a sparse hash lookup plus a temporarily incomplete receipt.
  // Recovery must match both hashes and leave the raw response unchanged.
  const hash = '0x' + 'a'.repeat(64)
  const from = '0x' + 'c'.repeat(40)
  const tx = { type: '0x6', hash, from, blockHash: '0x' + 'b'.repeat(64), blockNumber: '0xa', nonce: '0x1' }
  const frame = { mode: '0x1', flags: '0x3', data: '0x', value: '0x0', executionGas: '0x5000', stateGas: '0x0' }
  const frames = [frame, { ...frame, mode: '0x2', flags: '0x0' }]
  let complete = false
  await page.route('**/api/**', route => {
    const request = route.request()
    assert.equal(new URL(request.url()).searchParams.get('network'), devnet)
    const { method, params } = request.postDataJSON()
    if (method === 'eth_getTransactionByHash') return route.fulfill({ json: tx })
    if (method === 'eth_getTransactionReceipt') {
      const receipt = { type: '0x6', status: '0x0', gasUsed: '0x500', logs: [] }
      if (complete) Object.assign(receipt, { payer: from, frameReceipts: frames.map(() => ({ status: '0x1', logs: [] })) })
      return route.fulfill({ json: receipt })
    }
    if (method === 'eth_getBlockByNumber') {
      assert.deepEqual(params, [tx.blockNumber, true])
      const block = { hash: tx.blockHash, transactions: [{ ...tx, frames }] }
      return route.fulfill({ json: block })
    }
    assert.equal(method, 'eth_getBlockByHash')
    return route.fulfill({ json: { timestamp: '0x1' } })
  })
  await page.goto(base + '/tx/' + hash + '?network=' + devnet)
  await page.locator('.frame-status', { hasText: 'Unknown' }).nth(1).waitFor()
  complete = true
  await page.getByRole('button', { name: 'Retry' }).click()
  await page.locator('.frame-status', { hasText: 'Success' }).nth(1).waitFor()
  assert.deepEqual(await page.locator('.frame-mode').allTextContents(), ['Verify', 'Execute'])
  await page.locator('.frame-summary').last().click()
  assert.equal(await page.locator('.frame-details dt', { hasText: 'Mode' }).locator('+ dd').innerText(), 'SENDER')
  const metrics = page.locator('.frame-metrics dt')
  assert.deepEqual(await metrics.allTextContents(), ['Execution gas', 'State gas', 'Flags'])
  for (const width of [320, 390, 1280]) {
    await size(width)
    const tops = await metrics.evaluateAll(items => items.map(item => item.getBoundingClientRect().top))
    assert.equal(new Set(tops).size, 1)
  }
  assert.equal(await page.locator('.frame-flags .copy').getAttribute('aria-label'), 'Copy 0x0')
  assert.deepEqual(await page.locator('.tx-accounts dt').allTextContents(), ['Sender', 'Paymaster'])
  assert.equal(await page.locator('.frame-panel .summary-split').count(), 0)
  await page.getByRole('button', { name: 'Summary settings' }).click()
  await page.getByRole('button', { name: 'Receipt only' }).click()
  await page.getByRole('button', { name: 'Detailed', exact: true }).click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Generate Summary' }).click()
  assert.match(await page.locator('.tx-summary p').innerText(), /1 verification check passed/)
  await page.getByRole('button', { name: 'Close summary' }).click()
  await page.getByRole('button', { name: 'Gas', exact: true }).click()
  const gasModes = page.locator('.frame-gas .frame-mode')
  await gasModes.nth(1).waitFor()
  assert.deepEqual(await gasModes.allTextContents(), ['Verify', 'Execute'])
  await page.getByRole('button', { name: 'Raw', exact: true }).click()
  assert.deepEqual(JSON.parse(await page.locator('.chain-tabs pre').innerText()), tx)
  assert.deepEqual(errors, [])
  console.log('Hegota checks passed')
} finally {
  if (out) await page.screenshot({ path: out + '/last.png' })
  await browser.close()
}
