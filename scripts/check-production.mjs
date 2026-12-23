import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { cards } from '../src/social.ts'

const server = await preview({ preview: { host: '127.0.0.1', port: 0, strictPort: true } })
const origin = 'http://127.0.0.1:' + server.httpServer.address().port
const request = (path, options) => fetch(origin + path, options)
let browser
try {
  const details = ['token', 'address', 'block', 'tx']
  for (const card of [...Object.keys(cards), 'markets']) {
    const path = card === 'home' ? '/' : '/' + card + (details.includes(card) ? '/123' : '')
    const html = await (await request(path)).text()
    assert.ok(html.includes('/og/' + (card === 'markets' ? 'protocols' : card) + '.png'), path)
    assert.ok(!html.includes('.ts.net:'), path)
  }
  const snapshot = await request('/data/manifest.json')
  assert.match(snapshot.headers.get('cache-control') ?? '', /max-age=300/)
  const { updatedAt } = await snapshot.json()
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.setDefaultTimeout(12000)
  const unexpected = []
  page.on('pageerror', (error) => unexpected.push(error.message))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) return route.abort()
    if (url.pathname.startsWith('/api/')) {
      unexpected.push(url.pathname)
      return route.abort()
    }
    return route.continue()
  })
  for (const path of ['tokens', 'protocols', 'protocols?scope=mainnet', 'protocols?stage=0',
    'protocols?stage=1', 'protocols?stage=2', 'login']) {
    await page.goto(origin + '/' + path, { waitUntil: 'domcontentloaded' })
    const date = page.locator('time.snapshot-date')
    if (path === 'login') {
      await page.locator('.demo-values strong').first().filter({ hasText: /\$/ }).waitFor()
      assert.equal(await date.count(), 0)
    } else {
      await date.waitFor()
      assert.equal(await date.getAttribute('datetime'), updatedAt)
      await page.locator('tbody tr td a').nth(5).waitFor()
    }
    console.log('Snapshot loaded without live requests on /' + path)
  }
  await page.getByRole('button', { name: 'Continue with email' }).click()
  await page.locator('.preview-toast > div').waitFor()
  assert.equal(page.url(), origin + '/login')
  await page.goto(origin + '/wallet')
  await page.getByRole('heading', { name: 'Total balance' }).waitFor()
  await page.getByRole('link', { name: 'Activity', exact: true }).click()
  await page.reload()
  await page.locator('.portfolio-entry').first().waitFor()
  console.log('Demo wallet and activity loaded without live requests')
  assert.deepEqual(unexpected, [])
  const recent = await request('/api/recent')
  assert.equal(recent.status, 200)
  assert.match(recent.headers.get('cache-control'), /s-maxage=4$/)
  const { blocks } = await recent.json()
  assert.equal(blocks.length, 10)
  console.log('Live mainnet block', Number(blocks[0].number))
  const rpc = await request('/api/live?path=rpc', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ method: 'eth_chainId', params: [] }),
  })
  assert.equal(await rpc.json(), '0x1')
  assert.equal(rpc.headers.get('cache-control'), 'no-store')
  const invalid = await request('/api/markets')
  assert.equal(invalid.status, 400)
  assert.equal(invalid.headers.get('cache-control'), 'no-store')
} finally {
  await browser?.close()
  await server.close()
}
