import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'

const browser = await chromium.launch({ channel: 'chrome' })
const base = process.env.EXPLORER_URL || 'http://127.0.0.1:5193'
const out = process.env.DETAIL_OUT || 'docs/screenshots/loading-details'
await mkdir(out, { recursive: true })
const temp = await mkdtemp(join(tmpdir(), 'explorer-details-'))
const usdc = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
const errors = []
const mobile = process.env.DETAIL_MOBILE === '1'
const viewport = mobile ? { width: 390, height: 844 } : { width: 1220, height: 800 }
async function capture(type, path) {
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce' })
  page.on('pageerror', (e) => errors.push(e.message))
  const main = Promise.withResolvers()
  const auxiliary = Promise.withResolvers()
  const phases = []
  await page.route('**/{api,data}/**', async (route) => {
    const rpc = route.request().postDataJSON()
    const primary = rpc && (type === 'block' ? rpc.params[1] === true : rpc.method !== 'eth_getBlockByHash')
    await (primary ? main : auxiliary).promise
    await route.continue()
  })
  async function save() {
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    const file = join(temp, type + phases.length + '.png')
    await page.screenshot({ path: file })
    phases.push(file)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await page.goto(base + path, { waitUntil: 'domcontentloaded' })
  const pending = page.locator('.page .value-ghost, .page .table-ghost')
  await pending.first().waitFor()
  assert.equal(await page.locator('.page .spin').count(), 0)
  await save()
  main.resolve()
  if (type === 'tx') await page.locator('.details a[href^="/block/"]').waitFor()
  if (type === 'block') await page.locator('tbody tr:not(.table-ghost)').first().waitFor()
  if (type === 'address') await page.locator('.details .value-ghost').first().waitFor({ state: 'detached' })
  if (type === 'token')
    await page
      .locator('.details div')
      .filter({ hasText: 'Total supply' })
      .locator('dd .value-ghost')
      .waitFor({ state: 'detached' })
  assert.ok((await pending.count()) > 0, type + ' should retain ghosts for independent results')
  await save()
  auxiliary.resolve()
  await pending.first().waitFor({ state: 'detached' })
  assert.equal(await page.locator('.page .load-state').count(), 0)
  await save()
  await page.evaluate(() => window.scrollTo(0, 525))
  await save()
  const tx =
    type === 'block' ? await page.locator('tbody a[href^="/tx/"]').first().getAttribute('href') : null
  await page.close()
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    ...phases.flatMap((f) => ['-i', f]),
    '-filter_complex',
    '[0][1]hstack[top];[2][3]hstack[bottom];[top][bottom]vstack,scale=' + (mobile ? 780 : 1500) + ':-2',
    '-frames:v',
    '1',
    join(out, type + (mobile ? '-mobile' : '') + '.png'),
  ])
  console.log(type, path)
  return tx
}
async function checkScrolling(type, path) {
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce' })
  page.on('pageerror', (error) => errors.push(error.message))
  const pending = Promise.withResolvers()
  let requests = 0
  await page.route('**/api/address/**', async (route) => {
    if (new URL(route.request().url()).searchParams.get('cursor')) {
      requests++
      await pending.promise
    }
    await route.continue()
  })
  await page.goto(base + path, { waitUntil: 'domcontentloaded' })
  const rows = page.locator('tbody tr:not(.table-ghost)')
  const ghosts = page.locator('tbody tr.table-ghost')
  await rows.nth(19).waitFor()
  const first = rows.first().locator('a').first()
  const href = await first.getAttribute('href')
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await ghosts.first().waitFor()
  const position = await page.evaluate(() => window.scrollY)
  assert.equal(await rows.count(), 20)
  assert.equal(await first.getAttribute('href'), href)
  await page.screenshot({ path: join(out, type + '-scroll' + (mobile ? '-mobile' : '') + '.png') })
  pending.resolve()
  await rows.nth(20).waitFor()
  await ghosts.first().waitFor({ state: 'detached' })
  assert.equal(requests, 1)
  assert.equal(await first.getAttribute('href'), href)
  assert.equal(await page.evaluate(() => window.scrollY), position)
  assert.equal(await page.getByRole('button', { name: /^(Next|Previous)$/ }).count(), 0)
  const count = await rows.count()
  const exported = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export CSV' }).click()
  const csv = await readFile(await (await exported).path(), 'utf8')
  assert.equal(csv.split('\r\n').length, count + 1)
  if (type === 'token') {
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: 'Pause' }).waitFor()
    await rows.nth(20).waitFor({ state: 'detached' })
  }
  console.log(type, 'appended', count - 20, 'rows and exported', count)
  await page.close()
}
try {
  if (process.env.DETAIL_SCROLL === '1') {
    await checkScrolling('address', '/address/0x342bd0b04b7165e42e3a17762a70ca54b727f2c4')
    await checkScrolling('token', '/token/' + usdc)
  } else {
    const tx = await capture('block', '/block/26676053')
    await capture('tx', tx)
    await capture('address', '/address/' + usdc)
    await capture('token', '/token/' + usdc)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await rm(temp, { recursive: true, force: true })
}
