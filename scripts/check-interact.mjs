import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const base = process.env.EXPLORER_URL || 'http://127.0.0.1:5193'
const usdc = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
const weth = '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2'
const account = '0x342bd0b04b7165e42e3a17762a70ca54b727f2c4'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, colorScheme: 'light' })
const errors = []
const sent = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('request', (req) => {
  if (req.method() === 'POST' && req.url().includes('/api/contract/')) sent.push(req.postDataJSON().signature)
})
await page.addInitScript(() => {
  window.walletActions = []
  window.ethereum = { request: (args) => window.walletActions.push(args) }
})
const button = (name) => page.getByRole('button', { name, exact: true })
const search = page.getByLabel('Search functions')
async function capture(name) {
  await page.evaluate(() => document.fonts.ready)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' overflow')
  await page.screenshot({ path: 'docs/screenshots/' + name + '.png', animations: 'disabled' })
}
try {
  await page.goto(base + '/token/' + usdc)
  await button('Interact').click()
  await page.waitForURL(base + '/token/' + usdc + '?tab=interact')
  await page.locator('.contract-source').filter({ hasText: 'Implementation' }).waitFor()
  await page.locator('.contract-value').filter({ hasText: 'USDC' }).waitFor()
  await page.locator('.contract-value').nth(3).waitFor()
  await capture('interact')
  await search.fill('0x70a08231')
  await button('balanceOf(address)').click()
  await page.locator('.contract-inputs input').fill(account)
  const response = page.waitForResponse(
    (res) =>
      res.request().method() === 'POST' &&
      res.url().includes('/api/contract/') &&
      res.request().postDataJSON().signature === 'balanceOf(address)',
  )
  await button('Query').click()
  const { values } = await (await response).json()
  assert.match(values[0], /^\d+$/)
  await page.getByText(values[0], { exact: true }).waitFor()
  await capture('interact-balance')
  await button('Write').click()
  assert.equal(await page.getByText(/No transactions will be sent/i).count(), 0)
  await search.fill('transfer(')
  await button('transfer(address,uint256)').click()
  await page.locator('.contract-inputs input').first().fill(account)
  await page.locator('.contract-inputs input').last().fill('25000000')
  await capture('interact-write')
  await button('Preview write').click()
  await page.locator('.preview-toast strong').waitFor()
  assert.deepEqual(await page.evaluate(() => window.walletActions), [])
  assert.ok(
    sent.every((s) =>
      ['name()', 'symbol()', 'decimals()', 'totalSupply()', 'balanceOf(address)'].includes(s),
    ),
  )
  await button('Balance').click()
  await button('Read balance').waitFor()
  await page.goBack()
  await search.waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto(base + '/address/' + weth)
  await button('Interact').click()
  await page.getByRole('link', { name: 'Sourcify' }).waitFor()
  await page.locator('.contract-value').nth(3).waitFor()
  await page.locator('.address-index').evaluate((node) => node.scrollIntoView({ block: 'start' }))
  await capture('interact-mobile')
  await page.setViewportSize({ width: 320, height: 650 })
  await page.reload()
  await search.waitFor()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await button('Activity').click()
  await button('Export CSV').waitFor()
  await page.goto(base + '/address/' + account)
  await page.getByRole('heading', { name: /account/i }).waitFor()
  assert.equal(await button('Interact').count(), 0)
  assert.deepEqual(errors, [])
  console.log('Verified live USDC and WETH reads, write preview, routing, EOA and mobile layout.')
} finally {
  await browser.close()
}
