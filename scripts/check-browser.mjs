import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const url = process.env.EXPLORER_URL || 'http://127.0.0.1:5193'
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, colorScheme: 'light' })
page.setDefaultTimeout(30000)
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error' && !m.text().includes('Failed to load resource'))
    errors.push(m.text().slice(0, 300))
})
async function save(name) {
  await page.evaluate(() => document.fonts.ready)
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    name + ' overflow',
  )
  const toast = page.locator('.preview-toast > div')
  const withToast = (await toast.count()) > 0
  if (withToast)
    await page.waitForFunction(
      () => getComputedStyle(document.querySelector('.preview-toast > div')).opacity === '1',
    )
  await page.screenshot({
    path: 'docs/screenshots/' + name + '.png',
    animations: withToast ? 'allow' : 'disabled',
  })
  console.log(name, page.url())
}
const button = (name) => page.getByRole('button', { name, exact: true })
const link = (name) => page.getByRole('link', { name, exact: true }).first()
const rows = page.locator('tbody tr:not(.table-ghost)')
const open = async (path) => {
  await page.goto(url + path)
  assert.equal(await page.locator('dialog[open]').count(), 0)
}
// Failed logos become initials. Waiting for a fixed image count can then
// block forever on lazy images below the viewport.
const waitForTableImages = () =>
  page.waitForFunction(() =>
    Array.from(document.querySelectorAll('tbody img')).every((img) => {
      const rect = img.getBoundingClientRect()
      return rect.top >= innerHeight || rect.bottom <= 0 || img.complete
    }),
  )
const checkHighlight = async (selector) => {
  await page.waitForFunction((selector) => {
    const rail = document.querySelector(selector)
    const active = rail.querySelector('[aria-current="page"], [aria-pressed=true]')
    if (!active) return false
    const pill = getComputedStyle(rail, '::before')
    const rect = active.getBoundingClientRect()
    const x = rail.getBoundingClientRect().left + rail.clientLeft - rail.scrollLeft
    return (
      Math.abs(new DOMMatrix(pill.transform).m41 + x - rect.left) < 0.1 &&
      Math.abs(parseFloat(pill.width) - rect.width) < 0.1
    )
  }, selector)
}
const nav = async (name) => {
  await page.locator('#eth-nav').getByText(name, { exact: true }).click()
  await page.waitForURL('**/' + name.toLowerCase())
  await page.getByRole('heading', { name, exact: true }).waitFor()
  await checkHighlight('#eth-nav')
  assert.equal(await page.locator('dialog[open]').count(), 0)
}
const usdc = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
try {
  await open('/ethereum-account')
  const more = page.locator('.account-features').getByRole('switch', { name: 'More' })
  const accountInterface = page.locator('.account-interface')
  const checkInterface = async (expanded) => {
    assert.equal(await more.isChecked(), expanded)
    const text = await accountInterface.innerText()
    assert.match(text, /setOwners\(/)
    for (const name of ['recover', 'grantAccount', 'editPermissions', 'authenticate', 'authenticateTransaction', 'PermissionsEdited']) {
      assert.equal(text.includes(name + '('), expanded, name)
    }
    const filename = expanded ? 'EthereumAccountMore.sol' : 'EthereumAccount.sol'
    assert.equal(await page.locator('.account-filename').innerText(), filename)
    const source = await page.locator('.account-editor pre code').textContent()
    assert.doesNotMatch(source, /^import /m)
    assert.equal(source.includes('function editPermissions('), expanded)
    assert.equal(source.split('abstract contract AccountCore')[0].includes('contract WeightedGroup'), expanded)
  }
  await checkInterface(false)
  await more.check()
  await checkInterface(true)
  await more.uncheck()
  await checkInterface(false)

  await open('/')
  await page
    .getByRole('heading', {
      name: 'The platform for a neutral and uncensored internet', exact: true,
    })
    .waitFor()
  await save('home')
  const conceptButton = button('Design Preview')
  const concept = page.getByRole('dialog', { name: 'Tempo-flavored Ethereum' })
  const background = (el) => getComputedStyle(el).backgroundColor
  const actionPurple = await button('Submit search').evaluate(background)
  assert.equal(await conceptButton.evaluate(background), actionPurple)
  await conceptButton.click()
  assert.match(await concept.locator('#design-invite').innerText(), /to join a Signal group\.$/)
  assert.ok(await concept.evaluate((node) => node === document.activeElement))
  assert.match(await concept.locator('#design-invite').innerText(), /Want to productionize this app\?/)
  const dm = concept.getByRole('link', { name: 'DM me' })
  assert.equal(await dm.getAttribute('href'), 'https://x.com/noahlitvin')
  assert.equal(await dm.getAttribute('target'), '_blank')
  await save('design-concept')
  await page.keyboard.press('Escape')
  await concept.waitFor({ state: 'hidden' })
  assert.ok(await conceptButton.evaluate((el) => document.activeElement === el))
  assert.equal(await link('Log in').getAttribute('href'), '/login')
  await page.emulateMedia({ colorScheme: 'dark' })
  for (const selector of ['body', '.home']) {
    assert.equal(
      await page.locator(selector).evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgb(255, 255, 255)',
    )
  }
  await button('Explorer').click()
  assert.equal(await link('Docs').getAttribute('href'), 'https://ethereum.org/en/developers/docs/')
  await save('explorer-menu-dark')
  await page.keyboard.press('Escape')
  await page.emulateMedia({ colorScheme: 'light' })
  const search = page.getByRole('search').getByRole('textbox')
  await search.click()
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('.suggestions img')].filter((img) => img.naturalWidth > 0).length === 5,
  )
  await save('search')
  await search.fill('USDC')
  await search.press('Enter')
  const searchToast = page.locator('.preview-toast > div')
  assert.equal(await searchToast.innerText(), "Design Preview. I haven't actually built the app yet...")
  assert.equal(await search.inputValue(), 'USDC')
  assert.equal(new URL(page.url()).pathname, '/')
  await save('search-preview')
  await page.locator('.suggestions button').first().click()
  await page.waitForURL('**/token/' + usdc)
  await rows.nth(2).waitFor()
  await page.getByText('Total supply', { exact: true }).waitFor()
  await page.getByText('Price', { exact: true }).waitFor()
  assert.equal(await page.getByText(/Data Provided by DefiLlama/i).count(), 0)
  await page.locator('.page .value-ghost').first().waitFor({ state: 'detached' })
  assert.equal(await page.locator('.token-details > p').count(), 0)
  await save('token')
  assert.equal(await conceptButton.evaluate(background), actionPurple)
  assert.equal(await button('Submit search').evaluate(background), actionPurple)
  await page.keyboard.press('Control+k')
  assert.ok(await search.evaluate((el) => document.activeElement === el))
  await search.fill('What is the gas price?')
  await button('Submit search').click()
  assert.equal(await searchToast.innerText(), "Design Preview. I haven't actually built the app yet...")
  assert.equal(new URL(page.url()).pathname, '/token/' + usdc)
  await save('search-footer-preview')
  await page.locator('.suggestions button').first().click()
  await page.locator('.answer').getByText(/Gwei/).waitFor()
  await search.press('Escape')
  await nav('Tokens')
  await rows.nth(19).waitFor()
  await rows.first().locator('td').last().filter({ hasText: /\$/ }).waitFor()
  await waitForTableImages()
  const usdsIcon = page.getByRole('link', { name: 'USDS', exact: true }).locator('img')
  assert.equal(await usdsIcon.getAttribute('src'), '/brand/tokens/USDS.png')
  await usdsIcon.evaluate((img) => img.decode())
  assert.equal(await page.locator('table[aria-label=Tokens] tfoot, .page .credit').count(), 0)
  assert.equal(
    await page.locator('table[aria-label=Tokens] th').nth(5).getAttribute('aria-sort'),
    'descending',
  )
  const caps = (await rows.locator('td:nth-child(6)').allTextContents()).map((value) =>
    value === '—' ? -1 : Number(value.replace(/[$,]/g, '')),
  )
  assert.ok(caps.every((value, i) => Number.isFinite(value) && (!i || value <= caps[i - 1])))
  console.log('Market cap coverage', caps.filter((x) => x > 0).length, '/', caps.length)
  async function checkRanks(tableRows) {
    const ranks = await tableRows.locator('td:first-child').allTextContents()
    assert.deepEqual(
      ranks,
      ranks.map((_, index) => String(index + 1)),
    )
  }
  await checkRanks(rows)
  assert.equal(await page.locator('.snapshot-date').evaluate((el) => getComputedStyle(el).cursor), 'help')
  await save('tokens')
  const stageButton = page.locator('.stage-control > button')
  const stageMenu = page.locator('#stage-options')
  const chooseNetworks = async (label) => {
    await stageButton.click()
    await stageMenu.getByText(label, { exact: false }).click()
  }
  assert.equal(await stageButton.count(), 0)
  await link('AAPL').waitFor()
  await link('GOOGLc').waitFor()
  assert.equal(await link('GOOGLc').locator('svg').count(), 0)
  assert.match(await link('GOOGLc').getAttribute('href'), /^https:\/\/basescan.org/)
  await page.getByRole('button', { name: 'Token', exact: true }).click()
  assert.equal(await rows.first().locator('td').nth(1).innerText(), 'AAPL')
  // Keep a real response in flight to verify the entire loading layout.
  const pending = Promise.withResolvers()
  await page.route(
    '**/data/markets-*.json',
    async (route) => {
      await pending.promise
      await route.continue()
    },
    { times: 1 },
  )
  await nav('Protocols')
  const protocols = page.locator('table[aria-label="Protocols"]')
  const ranked = protocols.locator('tbody tr:not(.table-ghost)')
  await protocols.locator('tr.table-ghost').nth(9).waitFor()
  await page.locator('.metrics[aria-busy=true]').waitFor()
  assert.equal(await page.locator('.load-state').count(), 0)
  const loadingY = (await protocols.boundingBox()).y
  await save('protocols-loading')
  const marketResponse = page.waitForResponse('**/data/markets-*.json')
  pending.resolve()
  const markets = await (await marketResponse).json()
  await ranked.nth(20).waitFor()
  assert.ok(Math.abs((await protocols.boundingBox()).y - loadingY) < 2)
  await waitForTableImages()
  assert.equal(await page.getByText(/Data Provided by DefiLlama/i).count(), 0)
  async function checkNetworkAlignment() {
    const tabs = await page.locator('.market-filters').boundingBox()
    const networks = await stageButton.boundingBox()
    assert.ok(networks.x > tabs.x + tabs.width)
    assert.equal(networks.y + networks.height / 2, tabs.y + tabs.height / 2)
    assert.equal(networks.height, (await page.locator('.market-filters button').first().boundingBox()).height)
    assert.equal(
      (await page.locator('.dir-tools + .panel').boundingBox()).y - tabs.y - tabs.height,
      page.viewportSize().width < 1024 ? 8 : 16,
    )
    await stageButton.hover()
    const tooltip = page.getByRole('tooltip')
    const chains = tooltip.locator('tbody tr')
    await chains.first().waitFor()
    const byTvl = [...markets.groups.all].sort((a, b) => (markets.chainTvls[b] ?? -1) - (markets.chainTvls[a] ?? -1))
    assert.deepEqual(await tooltip.locator('table').first().locator('th').allTextContents(), ['Chain', 'TVL'])
    assert.deepEqual(await chains.locator('td:first-child').allTextContents(), byTvl)
    assert.equal(await chains.nth(1).locator('td').first().evaluate((el) => getComputedStyle(el).borderTopWidth), '1px')
    assert.match(await chains.first().locator('td').last().innerText(), /^\$/)
    const list = await tooltip.boundingBox()
    if (page.viewportSize().width < 1024) assert.ok(list.y >= networks.y + networks.height)
    else assert.ok(list.x + list.width <= networks.x)
    await page.keyboard.press('Escape')
  }
  await checkNetworkAlignment()
  await page.locator('.metrics').getByText('Swap Volume, 24h').waitFor()
  await checkRanks(ranked)
  await button('Category').waitFor()
  const filters = {
    Swaps: ['exchanges', /^Dexs$/],
    Lending: ['lending', /Lending$/],
    Derivatives: ['derivatives', /^(Derivatives|Interest Rate Derivatives|Options)$/],
    'Event Contracts': ['events', /^Prediction Market$/],
    Collectibles: ['collectibles', /^NFT Marketplace$/],
  }
  async function checkFiltered(label, scope) {
    await button(label).click()
    await page.locator('.market-filters button[aria-pressed=true]').filter({ hasText: label }).waitFor()
    await checkHighlight('.market-filters')
    await ranked.first().waitFor()
    const showVolume = !['Lending', 'Collectibles'].includes(label)
    assert.equal(await protocols.locator('th').filter({ hasText: 'Volume, 24h' }).count(), Number(showVolume))
    assert.equal(await protocols.locator('th').filter({ hasText: 'Category' }).count(), 0)
    assert.equal(await protocols.locator('.compact-category').count(), 0)
    await checkRanks(ranked)
    const [key, pattern] = filters[label]
    const expected = [...scope[key].protocols]
    if (label === 'Derivatives') expected.sort((a, b) => (b.openInterest ?? -1) - (a.openInterest ?? -1))
    assert.ok(expected.length && expected.every((row) => pattern.test(row.category)))
    const links = await ranked.evaluateAll((rows) =>
      rows.map((row) => row.cells[1].querySelector('a')?.getAttribute('href') ?? null),
    )
    assert.deepEqual(links, expected.slice(0, 100).map((row) => row.url))
    const primary = protocols.locator('th:nth-child(3)')
    assert.equal(
      (await primary.textContent()).trim(),
      label === 'Derivatives' ? 'Open Interest' : scope === markets ? 'Mainnet TVL' : 'Total TVL',
    )
    assert.equal(await primary.getAttribute('aria-sort'), 'descending')
    const amounts = (await ranked.locator('td:nth-child(3)').allTextContents()).map((v) =>
      v === '—' ? -1 : Number(v.replace(/[$,]/g, '')),
    )
    assert.ok(amounts.every((n, i) => Number.isFinite(n) && (!i || n <= amounts[i - 1])))
  }
  await save('protocols')
  assert.equal(await stageButton.getAttribute('aria-label'), 'Mainnet + L2s')
  const widths = await page
    .locator('.market-filters small')
    .evaluateAll((nodes) => nodes.map((node) => node.offsetWidth))
  assert.ok(new Set(widths).size > 1)
  await checkFiltered('Event Contracts', markets.combined)
  await waitForTableImages()
  await save('protocols-events')
  const meridian = markets.combined.events.protocols.find((p) => p.slug === 'meridian-predict')
  assert.ok(Number.isFinite(meridian?.volume24h))
  assert.equal(
    await ranked.filter({ hasText: 'Meridian Predict' }).locator('td:nth-child(4)').innerText(),
    '$' + Math.round(meridian.volume24h).toLocaleString('en-US'),
  )
  await checkFiltered('Derivatives', markets.combined)
  const variational = ranked.filter({ hasText: 'Variational' }).first()
  await variational.waitFor()
  assert.equal(await variational.locator('td:nth-child(4)').innerText(), '—')
  assert.match(await variational.locator('td:nth-child(3)').innerText(), /^[$]/)
  await waitForTableImages()
  await save('protocols-open-interest')
  await ranked.nth(99).scrollIntoViewIfNeeded()
  await ranked.nth(100).waitFor()
  await checkRanks(ranked)
  await button('All').click()
  await button('Category').waitFor()
  await chooseNetworks('Mainnet only')
  await page.waitForURL('**/protocols?scope=mainnet')
  await button('Total TVL').waitFor({ state: 'hidden' })
  await button('Category').waitFor()
  await save('protocols-mainnet')
  assert.equal(await page.getByRole('switch').count(), 0)
  assert.deepEqual(
    await page.locator('.market-filters button').evaluateAll((tabs) => tabs.map((tab) => tab.ariaLabel)),
    ['All', 'Swaps', 'Lending', 'Derivatives', 'Event Contracts', 'Collectibles'],
  )
  for (const label of Object.keys(filters)) {
    await checkFiltered(label, markets)
    if (label === 'Derivatives') await save('protocols-derivatives')
    if (label === 'Swaps') {
      await button('Volume, 24h').click()
      const amounts = (await ranked.locator('td:nth-child(4)').allTextContents())
        .filter((v) => v.startsWith('$'))
        .map((v) => Number(v.replace(/[$,]/g, '')))
      assert.ok(amounts.length > 1 && amounts.every((n, i) => !i || n <= amounts[i - 1]))
    }
  }
  await button('All').click()
  await page.locator('.market-filters button[aria-pressed=true]').filter({ hasText: 'All' }).waitFor()
  const summary = page.locator('.metrics strong')
  const mainnet = await summary.allTextContents()
  assert.ok(mainnet.every((n) => n.startsWith('$')))
  await chooseNetworks('Stage 1 or higher')
  await button('Total TVL').waitFor()
  await ranked.first().waitFor()
  assert.ok((await summary.allTextContents()).every((n, i) => n.startsWith('$') && n !== mainnet[i]))
  await save('protocols-l2')
  await stageButton.click()
  assert.equal(await stageMenu.getByText(/ETHBEAT/i).count(), 0)
  assert.equal(await stageMenu.getByText(/unclassified/i).count(), 0)
  assert.equal(await stageMenu.getByText('Stage 1 or higher').getAttribute('aria-pressed'), 'true')
  await save('protocols-stages')
  await page.keyboard.press('Escape')
  assert.ok(!(await stageMenu.isVisible()))
  await stageButton.click()
  await stageMenu.getByText('Stage 1 or higher').click()
  await page.locator('.stage-control > button').filter({ hasText: 'Stage 1+' }).waitFor()
  await page.waitForURL('**/protocols?scope=all&stage=1')
  await ranked.first().waitFor()
  await save('protocols-stage1')
  await stageButton.click()
  await stageMenu.getByText('All L2s').click()
  await page.waitForURL('**/protocols?scope=all&stage=all')
  await button('Mainnet + L2s').waitFor()
  await ranked.first().waitFor()
  assert.equal(await page.locator('.metrics button, #interest-breakdown').count(), 0)
  await page.locator('.metrics').getByText('Open Interest').click()
  assert.equal(await page.locator('dialog[open]').count(), 0)
  await save('protocols-interest')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('heading', { name: 'Protocols' }).click()
  await checkNetworkAlignment()
  await ranked.first().locator('.compact-category').waitFor()
  await save('protocols-mobile')
  await checkFiltered('Derivatives', markets.combined)
  await save('protocols-interest-mobile')
  await button('All').click()
  await ranked.first().locator('.compact-category').waitFor()
  await stageButton.click()
  const bounds = await stageMenu.boundingBox()
  assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= 390)
  await page.getByRole('heading', { name: 'Protocols' }).click()
  assert.ok(!(await stageMenu.isVisible()))
  assert.ok(
    await ranked
      .first()
      .locator('td:nth-child(4)')
      .evaluate((cell) => cell.getBoundingClientRect().right <= window.innerWidth),
  )
  await checkFiltered('Swaps', markets.combined)
  await save('protocols-swaps-mobile')
  assert.ok(
    await ranked
      .first()
      .locator('td:nth-child(3)')
      .evaluate((cell) => {
        const bounds = cell.getBoundingClientRect()
        return bounds.width > 0 && bounds.right <= window.innerWidth
      }),
  )
  await button('All').click()
  await ranked.first().locator('.compact-category').waitFor()
  await page.setViewportSize({ width: 1440, height: 1000 })
  await chooseNetworks('Mainnet only')
  await button('Total TVL').waitFor({ state: 'hidden' })
  await page.locator('.pool-yields summary').click()
  await button('APY').waitFor()
  await page.locator('.pool-yields').evaluate((node) => node.scrollIntoView())
  await save('pools')
  await open('/markets?category=bridges')
  await page.waitForURL('**/protocols?category=bridges')
  assert.equal(await button('All').getAttribute('aria-pressed'), 'true')
  await ranked.first().waitFor()
  await nav('Blocks')
  await rows.nth(19).waitFor()
  await save('blocks')
  await page.emulateMedia({ colorScheme: 'dark' })
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), 'dark')
  await save('blocks-dark')
  await page.emulateMedia({ colorScheme: 'light' })
  const heights = await rows.locator('td:first-child a').allTextContents()
  const first = Number(heights[0].replaceAll(',', ''))
  assert.ok(first > 20000000)
  heights.forEach((s, i) => assert.equal(Number(s.replaceAll(',', '')), first - i))
  await button('Pause').click()
  await button('Continue').click()
  await rows.first().locator('a').first().click()
  await page.waitForURL('**/block/*')
  await page.getByRole('heading', { name: 'Transactions', exact: true }).waitFor()
  await rows.first().waitFor()
  await save('block')
  await rows.first().locator('a').first().click()
  await page.waitForURL('**/tx/*')
  await button('Receipt').waitFor()
  await page.locator('.page .value-ghost').first().waitFor({ state: 'detached' })
  await save('tx')
  await nav('Activity')
  await rows.nth(39).waitFor()
  await save('activity')
  // Hold one real response until the scrolled loading state is visible.
  let release
  const gate = new Promise((resolve) => {
    release = resolve
  })
  await page.route(
    '**/api/activity/**',
    async (route) => {
      await gate
      await route.continue()
    },
    { times: 1 },
  )
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.locator('tr.table-ghost').first().waitFor()
  await save('activity-loading')
  release()
  await rows.nth(40).waitFor()
  await button('Continue').waitFor()
  const txLinks = await page
    .locator('.chain-activity tbody a[href^="/tx/"]')
    .evaluateAll((items) => items.map((a) => a.href))
  assert.equal(new Set(txLinks).size, txLinks.length)
  await button('Continue').click()
  await button('Pause').waitFor()
  // Leave room in the browser's timing buffer for the login preload checks.
  await page.evaluate(() => performance.clearResourceTimings())
  await link('Log in').click()
  async function checkLoginMethods() {
    await page.getByText('Choose or create an account.', { exact: true }).waitFor()
    const sizes = await page
      .locator('.login-methods a[href="/terminal"]')
      .evaluateAll((links) => links.map((el) => [el.offsetWidth, el.offsetHeight]))
    assert.equal(sizes.length, 3)
    assert.deepEqual(sizes, Array(3).fill([sizes[0][0], 40]))
    assert.equal(await page.locator('.wallet-row[href="/terminal"]').count(), 12)
  }
  await checkLoginMethods()
  const filter = page.getByPlaceholder('Search wallets')
  await filter.waitFor()
  assert.equal(await page.locator('.eth-header, .footer-box').count(), 0)
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))))
  await page.locator('.demo-values strong').first().filter({ hasText: /\$/ }).waitFor()
  assert.equal(await page.locator('.login-demo .snapshot-date').count(), 0)
  assert.equal(await page.locator('.wallet-list h3').count(), 0)
  await page.locator('.wallet-list[data-more=true]').waitFor()
  assert.equal(await page.locator('.wallet-row bdi').first().textContent(), 'Ambire')
  assert.equal(await page.locator('.wallet-row').filter({ hasText: 'Enkrypt' }).count(), 0)
  await page.getByRole('heading', { name: 'Buy and sell tokens on Ethereum' }).waitFor()
  assert.deepEqual(await page.locator('.demo-trading .demo-groups button').allTextContents(), [
    'Stock tokens', 'Stablecoins', 'DeFi tokens',
  ])
  assert.equal(await button('Stock tokens').getAttribute('aria-pressed'), 'true')
  await page.waitForFunction(() => {
    const resources = performance.getEntriesByType('resource').map((entry) => new URL(entry.name).pathname)
    return (
      ['/data/lend.json', '/brand/aave.svg', '/brand/meridian.svg', '/brand/models/claude.svg'].every((path) =>
        resources.includes(path),
      ) && resources.filter((path) => path.startsWith('/brand/collections/')).length >= 50
    )
  })
  await save('login')
  await button('Pause carousel').click()
  async function venueGlow(control) {
    const glow = await control.evaluate((el) => ({
      size: [el.offsetWidth, el.offsetHeight],
      radius: getComputedStyle(el).borderRadius,
      shadow: getComputedStyle(el).boxShadow,
      mist: getComputedStyle(el, '::before').backgroundImage,
    }))
    assert.deepEqual(glow.size, [72, 40])
    assert.equal(glow.radius, '14px')
    assert.notEqual(glow.shadow, 'none')
    assert.equal(glow.mist.match(/radial-gradient/g)?.length, 2)
    return [glow.shadow, glow.mist]
  }
  const help = button('How swap prices work')
  const swapGlow = await venueGlow(help)
  await help.hover()
  await page.getByRole('tooltip').waitFor()
  await save('login-swap')
  await page.keyboard.press('Escape')
  const stockTabs = await button('Stock tokens').boundingBox()
  await button('Stablecoins').click()
  const tokenRow = page.locator('.demo-tokens:not([inert])')
  assert.equal(await tokenRow.locator('button').first().getAttribute('aria-label'), 'USDC')
  await button('Stock tokens').click()
  assert.deepEqual(await button('Stock tokens').boundingBox(), stockTabs)
  assert.equal(await tokenRow.locator('button').count(), 4)
  assert.equal(await button('USDC').count(), 0)
  assert.equal(await tokenRow.evaluate((el) => getComputedStyle(el).transitionProperty), 'opacity')
  assert.equal(await tokenRow.evaluate((el) => getComputedStyle(el).transform), 'none')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(await tokenRow.evaluate((el) => getComputedStyle(el).transitionDuration), '0s')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const quoteBounds = await page.locator('.demo-values').boundingBox()
  assert.equal(await page.locator('.demo-values > div > strong:first-child').count(), 2)
  const swapBounds = await help.boundingBox()
  assert.ok(Math.abs(swapBounds.x + swapBounds.width / 2 - quoteBounds.x - quoteBounds.width / 2) < 1)
  assert.ok(Math.abs(swapBounds.y + swapBounds.height / 2 - quoteBounds.y - quoteBounds.height / 2) < 1)
  for (const [symbol, network] of [
    ['NVDAon', 'Ethereum'],
    ['AAPL', 'Robinhood Chain'],
    ['TSLAx', 'Ethereum'],
    ['GOOGLc', 'Base'],
  ]) {
    await button(symbol).click()
    assert.equal(await page.locator('.stock-network').innerText(), network)
    assert.equal(await help.locator('svg').count(), 2)
    assert.ok(
      await help
        .locator('svg')
        .evaluateAll((icons) =>
          icons.every((icon) => getComputedStyle(icon).fill === getComputedStyle(icon).color),
        ),
    )
    assert.equal(await page.locator('.demo-trading a').count(), 0)
  }
  await page.locator('.demo-values strong').first().filter({ hasText: /\$/ }).waitFor()
  await page.locator('.demo-tokens:not([inert]) img').evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())))
  assert.equal(await page.locator('.demo-tokens:not([inert]) img').count(), 4)
  assert.equal(await page.locator('.demo-tokens small').count(), 0)
  assert.equal(await button('AAPL').locator('img').getAttribute('src'), '/brand/aapl.svg')
  await save('login-stocks')
  await button('DeFi tokens').click()
  await button('ENA').click()
  await page.locator('.demo-values strong').first().filter({ hasText: /\$/ }).waitFor()
  assert.match(await page.locator('.demo-values').innerText(), /ENA price/)
  await button('Stablecoins').click()
  await button('USDC').click()
  assert.match(await page.locator('.demo-values').innerText(), /USDC price/)
  await button('EURC').click()
  await button('EURC')
    .locator('img')
    .evaluate((img) => img.decode())
  await page.locator('.demo-values strong').first().filter({ hasText: /\$/ }).waitFor()
  assert.match(await page.locator('.demo-values').innerText(), /EURC price/)
  await save('login-eurc')
  await button('BOLD').click()
  await page.locator('.demo-values strong').first().filter({ hasText: /\$/ }).waitFor()
  assert.match(await page.locator('.demo-values').innerText(), /BOLD price/)
  assert.equal(await page.locator('.login-demo .credit').count(), 0)
  await page
    .locator('.demo-tokens:not([inert]) img')
    .evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode().catch(() => {}))))
  await save('login-bold')
  await button('Restart carousel').click()
  await button('Pause carousel').waitFor()
  async function checkProvider(name) {
    const provider = page.locator('.hosted-provider').getByRole('link', { name, exact: true })
    assert.equal(
      await provider.getAttribute('href'),
      name === 'Privy' ? 'https://www.privy.io/' : 'https://www.turnkey.com/',
    )
    assert.equal(await provider.getAttribute('target'), '_blank')
    await provider.locator('img').evaluate((el) => el.decode())
  }
  await page.getByText('You hold your account', { exact: true }).waitFor()
  const switchToTurnkey = button('Privy, switch to Turnkey')
  const switchToPrivy = button('Turnkey, switch to Privy')
  await page.getByRole('group', { name: 'Privy' }).waitFor()
  await checkProvider('Privy')
  await page.waitForFunction(
    () => performance.getEntriesByName(new URL('/brand/turnkey.svg', location.href).href).length > 0,
  )
  await switchToTurnkey.locator('svg').click()
  await page.getByRole('group', { name: 'Turnkey' }).waitFor()
  await checkProvider('Turnkey')
  await save('login-turnkey')
  await switchToPrivy.press('Enter')
  assert.ok(await switchToTurnkey.evaluate((el) => document.activeElement === el))
  await switchToTurnkey.press('Space')
  assert.ok(await switchToPrivy.evaluate((el) => document.activeElement === el))
  assert.equal(await page.locator('.preview-toast > div').count(), 0)
  await checkLoginMethods()
  await save('login-hosted')
  await button('Next slide').click()
  const leverage = page.getByRole('slider', { name: 'Leverage' })
  const lendingTabs = page.locator('.demo-lending .demo-groups')
  const lendingY = (await lendingTabs.boundingBox()).y
  const lendingIntro = 'Lend tokens to earn passive yield, or borrow them for advanced strategies with swaps.'
  async function checkLendingTab(name) {
    assert.equal(await lendingTabs.locator('[aria-pressed=true]').innerText(), name)
    assert.equal((await lendingTabs.boundingBox()).y, lendingY)
    assert.equal(await page.locator('.demo-lending > p').innerText(), lendingIntro)
    assert.equal(await leverage.count(), 0)
  }
  await checkLendingTab('Lend')
  assert.equal(await page.locator('.strategy-diagram').count(), 0)
  assert.equal(await page.locator('.lend-values strong').first().innerText(), '1,000 USDC')
  await page.locator('.lend-diagram[aria-busy=false]').waitFor()
  assert.equal(await page.locator('.login-demo .snapshot-date').count(), 0)
  const { apy, morphoApy } = await (await page.request.get(url + '/data/lend.json')).json()
  assert.ok(Number.isFinite(apy) && Number.isFinite(morphoApy))
  const averageApy = (apy + morphoApy) / 2
  assert.equal(await page.locator('.lend-values strong').count(), 2)
  assert.equal(
    await page.locator('.lend-values strong').last().innerText(),
    '+' + ((1000 * averageApy) / 100).toFixed(2) + ' USDC',
  )
  assert.equal(await page.locator('.lend-diagram rect').count(), 12)
  const lendBounds = await page.locator('.lend-values').boundingBox()
  assert.equal(await page.locator('.lend-values > div > strong:first-child').count(), 2)
  assert.equal(lendBounds.height, quoteBounds.height)
  const axis = await page.locator('.lend-axis').boundingBox()
  assert.ok(axis.y + axis.height < lendBounds.y)
  const lendHelp = button('How Aave and Morpho work')
  const lendTip = await lendHelp.boundingBox()
  assert.deepEqual(await venueGlow(lendHelp), swapGlow)
  assert.ok(Math.abs(lendTip.x + lendTip.width / 2 - lendBounds.x - lendBounds.width / 2) < 1)
  assert.ok(Math.abs(lendTip.y + lendTip.height / 2 - lendBounds.y - lendBounds.height / 2) < 1)
  const lendingMarks = lendHelp.locator('img')
  assert.equal(await lendingMarks.count(), 2)
  await lendingMarks.evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())))
  assert.equal(await page.locator('.lend-values button').count(), 1)
  await save('login-lend')
  await lendHelp.hover()
  assert.match(await page.getByRole('tooltip').innerText(), /Aave.*shared pool\. On Morpho, Gauntlet.*lending markets\./)
  await save('login-lending-rates')
  await lendHelp.press('Escape')
  assert.equal(await page.getByRole('tooltip').count(), 0)
  async function checkStrategy(name, steps, values) {
    await button(name).click()
    await checkLendingTab(name)
    const diagram = page.locator('.strategy-diagram')
    await diagram.locator('img').evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())))
    assert.deepEqual(await page.locator('.strategy-diagram > div > span').allTextContents(), steps)
    assert.deepEqual(await page.locator('.strategy-values strong').allTextContents(), values)
  }
  async function checkRiskTooltip(label) {
    await button(label).hover()
    assert.match(await page.getByRole('tooltip').innerText(), /liquidation/i)
    await button(label).press('Escape')
    assert.equal(await page.getByRole('tooltip').count(), 0)
  }
  await checkStrategy('Loop', ['Supply wstETH', 'Borrow ETH', 'Stake & wrap'], ['3.41%', '1.96%', '4.87%'])
  await page
    .getByText('Stake more ETH with borrowed ETH. Earn the spread while staking pays more than borrowing costs.')
    .waitFor()
  assert.match(await page.locator('.strategy-diagram strong').nth(1).innerText(), /^\d+\.\d{3}$/)
  await page.getByText('+1.00 wstETH').waitFor()
  await save('login-looper')
  await page.getByText('Est. Staking', { exact: true }).waitFor()
  await page.getByText('Est. Borrowing Cost', { exact: true }).waitFor()
  assert.equal(await page.locator('.strategy-preview > button').count(), 0)
  await checkRiskTooltip('2× loop')
  await checkStrategy('Short', ['Supply USDC', 'Borrow ETH', 'Sell for USDC'], ['2,000', '1,800', '+200 USDC'])
  await save('login-short')
  assert.equal(await page.locator('.strategy-preview > button').count(), 0)
  await checkRiskTooltip('Gross profit')
  await button('Lend').click()
  await checkLendingTab('Lend')
  assert.equal(await page.locator('.strategy-diagram').count(), 0)
  assert.equal(await page.locator('.lend-diagram rect').count(), 12)
  await button('Next slide').click()
  await page.getByRole('heading', { name: 'Trade perpetual futures, binary options, and event contracts on Ethereum' }).waitFor()
  const derivativesHelp = button('How Meridian and Derive work')
  const venues = derivativesHelp.locator('img')
  await venues.evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())))
  assert.deepEqual(await venues.evaluateAll((imgs) => imgs.map((img) => img.alt)), [
    'Meridian',
    'Derive',
  ])
  const panelStyle = (el) => {
    const style = getComputedStyle(el)
    return [style.backgroundColor, style.boxShadow]
  }
  const accountPanel = await page.locator('.derivatives-examples > div').first().evaluate(panelStyle)
  assert.deepEqual(await venueGlow(derivativesHelp), swapGlow)
  const routes = await page.locator('.demo-derivatives .demo-routes path').evaluateAll((paths) => {
    const center = (el) => {
      const rect = el.getBoundingClientRect()
      return rect.left + rect.width / 2
    }
    const sources = Array.from(document.querySelectorAll('.demo-derivatives .venue-help img'), center)
    const accounts = Array.from(document.querySelectorAll('.derivatives-examples > div'), center)
    return paths.map((path) => {
      const x = (distance) => path.getPointAtLength(distance).matrixTransform(path.getScreenCTM()).x
      return [
        sources.findIndex((px) => Math.abs(px - x(0)) < 0.5),
        accounts.findIndex((px) => Math.abs(px - x(path.getTotalLength())) < 0.5),
      ]
    })
  })
  assert.deepEqual(routes, [
    [0, 0],
    [1, 1],
  ])
  const positions = page.getByRole('group', { name: 'Perps Account' })
  assert.deepEqual(await positions.locator('strong').allTextContents(), ['ANT', 'EUR'])
  assert.deepEqual(await positions.locator('.position-badge').allTextContents(), ['Long', 'Short'])
  assert.deepEqual(await positions.locator('.derivatives-position div span').allTextContents(), [
    '2× leverage',
    '5× leverage',
  ])
  await positions.getByRole('img', { name: 'Anthropic' }).evaluate((img) => img.decode())
  assert.equal(await positions.locator('.euro-mark svg').count(), 1)
  const events = page.getByRole('group', { name: 'Predict Account' })
  assert.deepEqual(await events.locator('strong').allTextContents(), [
    'BTC over $100k in 2027?',
    'Republican US president in 2028?',
  ])
  assert.deepEqual(await events.locator('.derivatives-event span').allTextContents(), ['Yes', 'No'])
  await page.getByText('Go long or short with leverage or predict events.', { exact: true }).waitFor()
  await save('login-derivatives')
  await derivativesHelp.hover()
  assert.match(await page.getByRole('tooltip').innerText(), /Meridian.*perps.*event contract combos\. Derive offers binary options, perps, spot, and more\./)
  await page.keyboard.press('Escape')
  assert.equal(await page.getByRole('tooltip').count(), 0)
  await button('Next slide').click()
  await page.getByRole('heading', { name: 'Collect and publish on Ethereum' }).waitFor()
  const art = page.locator('.nft-prints img')
  const bands = page.locator('.nft-band')
  assert.equal(await bands.count(), 5)
  assert.equal(await art.evaluateAll((imgs) => new Set(imgs.map((img) => img.src)).size), 50)
  await art.evaluateAll((images) => Promise.all(images.map((img) => img.decode())))
  assert.ok(
    await art.evaluateAll((images) =>
      images.every((img) => {
        const { borderRadius, objectFit } = getComputedStyle(img)
        return img.width === img.height && img.width <= 36 && borderRadius === '50%' && objectFit === 'cover'
      }),
    ),
  )
  const galleryTabs = page.locator('.demo-collectibles .demo-groups')
  assert.ok(
    await bands.evaluateAll((rows) =>
      rows.every((row) => {
        const { left, right } = row.parentElement.getBoundingClientRect()
        const portraits = [...row.querySelectorAll('img')].map((img) => img.getBoundingClientRect())
        return portraits.some((r) => r.left < left + 50) && portraits.some((r) => r.right > right - 50)
      }),
    ),
    'Each portrait row should span the gallery',
  )
  const galleryY = (await galleryTabs.boundingBox()).y
  async function checkCaption(name, gap = 16) {
    const caption = await page.locator('.demo-collectibles p').boundingBox()
    const example = await page
      .locator('.nft-band, .domain-names, .attestation-routes')
      .first()
      .boundingBox()
    assert.equal(example.y - caption.y - caption.height, gap)
    assert.equal(caption.y - galleryY - (await galleryTabs.boundingBox()).height, 24)
    assert.equal((await galleryTabs.boundingBox()).y, galleryY)
    await save(name)
  }
  await page.getByText('Create and collect the most valuable digital art.', { exact: true }).waitFor()
  await checkCaption('login-collectibles')
  assert.equal(await page.locator('.nft-prints button').count(), 0)
  assert.match(await page.locator('.nft-surface').evaluate((el) => getComputedStyle(el).filter), /gallery-lens/)
  assert.equal(await art.evaluateAll((imgs) => imgs.some((img) => img.getAnimations().length)), false)
  const initial = await bands.evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().x))
  await page.waitForFunction(
    (start) => [...document.querySelectorAll('.nft-band')].every((row, i) => {
      const delta = row.getBoundingClientRect().x - start[i]
      return i % 2 ? delta > 3 : delta < -3
    }),
    initial,
  )
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.ok(await bands.evaluateAll((rows) => rows.every((row) => !row.getAnimations().length)))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await button('Domains').click()
  await page.locator('.domain-names').waitFor()
  assert.deepEqual(await page.locator('.domain-names dt').allTextContents(), [
    'tempoflavoredethereum.eth',
    'tempoflavoredethereum.gwei',
  ])
  assert.equal(await page.locator('.domain-names').evaluate((el) => getComputedStyle(el).borderWidth), '1px')
  await checkCaption('login-ens')
  await button('Attestations').click()
  await page.getByText('Stored on Ethereum', { exact: true }).waitFor()
  await page.getByText(/public history, signed by your account, forever/).waitFor()
  await checkCaption('login-eas', 24)
  await button('Next slide').click()
  await page.getByRole('heading', { name: 'Transact with AI agents on Ethereum' }).waitFor()
  const marks = page.locator('.agent-marks img, .agent-network img')
  assert.equal(await marks.count(), 6)
  const providerHelp = button('How Venice and Cloudflare work')
  assert.deepEqual(await venueGlow(providerHelp), swapGlow)
  assert.deepEqual(await providerHelp.locator('img').evaluateAll((imgs) => imgs.map((img) => img.getAttribute('src'))), [
    '/brand/models/venice.svg',
    '/brand/models/cloudflare.svg',
  ])
  const inference = await page.locator('.agent-network path').evaluateAll((paths) => {
    const targets = document.querySelectorAll('.agent-label, .agent-network img, .agent-marks img')
    const ports = Array.from(targets, (el) => el.getBoundingClientRect())
    return paths.map((path) =>
      [0, path.getTotalLength()].map((distance, end) => {
        const { x, y } = path.getPointAtLength(distance).matrixTransform(path.getScreenCTM())
        return ports.findIndex((rect) =>
          Math.abs(rect.left + rect.width / 2 - x) < 0.5 && Math.abs((end ? rect.top : rect.bottom) - y) < 10,
        )
      }),
    )
  })
  assert.deepEqual(inference, [
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 4],
    [2, 5],
    [0, 6],
  ])
  assert.deepEqual(await page.locator('.agent-marks > div').allTextContents(), [
    'Claude',
    'DeepSeek',
    'Qwen',
    'GPT',
  ])
  await page.getByText('Qwen', { exact: true }).waitFor()
  const agentLabel = page.locator('.agent-label')
  assert.equal(await agentLabel.innerText(), 'Your agent')
  assert.deepEqual(await agentLabel.evaluate(panelStyle), accountPanel)
  assert.deepEqual(
    await agentLabel.evaluate((el) => [
      el.offsetWidth, el.offsetHeight, getComputedStyle(el).borderRadius,
      getComputedStyle(el, '::before').backgroundImage,
    ]),
    [120, 38, '12px', 'none'],
  )
  const permissions = page.locator('.agent-permissions + svg path')
  const permissionLabels = ['Daily limit', 'Review each']
  assert.deepEqual(await page.locator('.agent-permissions button').allTextContents(), permissionLabels)
  for (const label of permissionLabels) {
    assert.ok(
      await button(label).evaluate((el) => {
        const text = document.createRange()
        text.selectNodeContents(el.lastChild)
        return text.getClientRects().length === 1 && el.scrollWidth <= el.clientWidth
      }),
    )
  }
  assert.equal(await permissions.count(), 2)
  const offsets = await permissions.evaluateAll((paths) => {
    const center = (element) => {
      const rect = element.getBoundingClientRect()
      return rect.left + rect.width / 2
    }
    const buttons = document.querySelectorAll('.demo-agents .demo-groups button')
    const agent = document.querySelector('.agent-label')
    return paths.flatMap((path, i) => {
      const x = (distance) => path.getPointAtLength(distance).matrixTransform(path.getScreenCTM()).x
      return [x(0) - center(buttons[i]), x(path.getTotalLength()) - center(agent)]
    })
  })
  assert.ok(offsets.every((offset) => Math.abs(offset) < 0.5))
  assert.equal(await permissions.first().getAttribute('stroke'), 'var(--text)')
  assert.equal(await permissions.last().getAttribute('stroke'), 'currentColor')
  await marks.evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())))
  assert.equal(await button('Daily limit').getAttribute('aria-pressed'), 'true')
  await page.getByRole('heading', { name: 'Session Key' }).waitFor()
  await page.getByText('Max 25 USDC per day', { exact: true }).waitFor()
  await page.getByText('tempoflavoredethereum.eth', { exact: true }).waitFor()
  assert.ok(
    (await button('Daily limit').boundingBox()).y < (await page.locator('.agent-policy').boundingBox()).y,
  )
  await save('login-agents')
  await button('Review each').click()
  assert.equal(await permissions.first().getAttribute('stroke'), 'currentColor')
  assert.equal(await permissions.last().getAttribute('stroke'), 'var(--text)')
  await page.getByText('You approve each transaction in the app before it’s sent.', { exact: true }).waitFor()
  await save('login-agent-review')
  await providerHelp.hover()
  assert.match(await page.getByRole('tooltip').innerText(), /Venice.*private inference.*USDC on Base.*Cloudflare.*per request.*stablecoins/)
  await page.keyboard.press('Escape')
  await button('Next slide').click()
  const privacy = page.locator('.demo-privacy')
  const privacyHelp = button('How Tornado Cash and Privacy Pools work')
  async function checkPrivacy() {
    await privacy.getByRole('heading', { name: 'Be incognito on Ethereum', exact: true }).waitFor()
    assert.equal(await button('Show Privacy').getAttribute('aria-pressed'), 'true')
    assert.equal(await privacy.locator('.venue-help > button').count(), 1)
    assert.equal(await privacy.getByRole('link').count(), 0)
    assert.deepEqual(await venueGlow(privacyHelp), swapGlow)
    assert.deepEqual(await privacy.locator('.privacy-accounts span').allTextContents(), [
      'Alice’s account', 'Bob’s account', 'Carol’s account', 'Daniel’s account', 'Alice’s new account', 'Bob’s other account',
    ])
    assert.equal(await privacy.locator('.demo-values').count(), 0)
    assert.equal(await privacy.locator('[data-tooltip]').count(), 1)
    const icons = privacyHelp.locator('img')
    assert.equal(await icons.count(), 2)
    await icons.evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())))
  }
  await checkPrivacy()
  await save('login-privacy')
  await privacyHelp.hover()
  const privacyTip = await page.getByRole('tooltip').innerText()
  assert.match(privacyTip, /Tornado Cash/)
  assert.match(privacyTip, /Privacy Pools/)
  await privacyHelp.press('Escape')
  assert.equal(await page.getByRole('tooltip').count(), 0)
  await button('Next slide').press('Enter')
  await button('Stablecoins').waitFor()
  await button('Previous slide').press('Enter')
  await privacy.waitFor()
  await button('Previous slide').click()
  await button('Daily limit').waitFor()
  await button('Previous slide').click()
  await button('NFTs').waitFor()
  await button('Previous slide').click()
  await button('Previous slide').click()
  assert.equal(await button('Lend').getAttribute('aria-pressed'), 'true')
  await button('Show Tokens').click()
  await button('Stablecoins').waitFor()
  const fixedHeight = await page.locator('.wallet-list').evaluate((el) => el.clientHeight)
  const walletFilterPosition = await page.locator('.wallet-filter').boundingBox()
  await page.locator('.wallet-list').hover()
  await page.mouse.wheel(0, 500)
  await page.locator('.wallet-list[data-more=false]').waitFor()
  assert.ok(await page.locator('.wallet-list').evaluate((el) => el.scrollTop > 0))
  assert.deepEqual(await page.locator('.wallet-filter').boundingBox(), walletFilterPosition)
  await filter.fill('rabby')
  await page.locator('.wallet-list[data-more=false]').waitFor()
  assert.equal(await page.locator('.wallet-row').count(), 1)
  assert.equal(await page.locator('.wallet-list').evaluate((el) => el.clientHeight), fixedHeight)
  // Record requests even if the app handles provider errors or reloads the page.
  const walletRequests = []
  await page.exposeFunction('recordWalletRequest', ({ method } = {}) => {
    walletRequests.push(method)
    return []
  })
  async function checkLoginLink(name) {
    assert.equal(await link(name).getAttribute('href'), '/terminal')
    await link(name).click()
    await page.waitForURL(url + '/terminal')
    await page.getByRole('heading', { name: 'Wallet balance', exact: true }).waitFor()
    assert.equal(await page.locator('.preview-toast > div').count(), 0)
    assert.deepEqual(walletRequests, [], name + ' contacted a wallet')
    await page.goBack()
    await page.waitForURL(url + '/login')
    await filter.waitFor()
  }
  await checkLoginLink('Rabby Wallet')
  await filter.fill('wallet connect')
  await checkLoginLink('WalletConnect')
  for (const [kind, wallet] of [
    ['Browser Wallet', 'Ambire'],
    ['Mobile Wallet', 'WalletConnect'],
  ]) {
    await filter.fill(kind)
    assert.equal(await link(wallet).locator('small').textContent(), kind)
  }
  await filter.fill('hardware')
  assert.deepEqual(await page.locator('.wallet-row bdi').allTextContents(), ['Ledger', 'Trezor'])
  await checkLoginLink('Ledger')
  await filter.fill('passkey')
  await checkLoginLink('Porto')
  for (const provider of ['Privy', 'Turnkey']) {
    for (const method of ['Google', 'email', 'mobile']) {
      if (provider === 'Turnkey') await switchToTurnkey.click()
      await page.getByRole('group', { name: provider }).waitFor()
      await checkLoginLink('Continue with ' + method)
    }
  }
  await open('/address/' + usdc)
  await rows.first().waitFor()
  await page.getByText('Balance', { exact: true }).waitFor()
  await save('address')
  await page.setViewportSize({ width: 390, height: 844 })
  await save('address-mobile')
  await open('/login')
  await filter.waitFor()
  assert.equal(await filter.evaluate((el) => getComputedStyle(el, '::placeholder').fontSize), '13px')
  assert.equal(await filter.evaluate((el) => getComputedStyle(el).fontSize), '16px')
  assert.equal(await page.locator('.login-demo').count(), 0)
  await checkLoginMethods()
  assert.equal(await page.locator('.wallet-row bdi').first().textContent(), 'Rainbow')
  await save('login-mobile')
  await switchToTurnkey.focus()
  assert.equal(await page.getByRole('tooltip').count(), 0)
  for (const [control, provider] of [[switchToTurnkey, 'Turnkey'], [switchToPrivy, 'Privy']]) {
    await control.click()
    await checkProvider(provider)
    assert.equal(await page.getByRole('tooltip').count(), 0)
  }
  await filter.fill('rain')
  await button('Explore features').click()
  await page.locator('.demo-values strong').first().filter({ hasText: /\$/ }).waitFor()
  async function checkCarouselControls() {
    const dots = await page.locator('.demo-pages').boundingBox()
    const controls = await page.locator('.demo-controls').boundingBox()
    assert.ok(dots.x < 24 && dots.y < 32 && dots.x + dots.width < controls.x)
    assert.ok(controls.x + controls.width <= page.viewportSize().width)
  }
  await checkCarouselControls()
  assert.equal(await page.locator('.login-demo .snapshot-date').count(), 0)
  await save('login-features-mobile')
  for (const slide of ['Lending', 'Derivatives', 'Collectibles', 'AI agents']) {
    await button('Show ' + slide).click()
    await page.getByRole('group', { name: slide, exact: true }).waitFor()
    assert.equal(await page.locator('.login-demo .snapshot-date').count(), 0)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (slide === 'Derivatives') {
      assert.ok((await events.boundingBox()).width > (await positions.boundingBox()).width)
      await save('login-derivatives-mobile')
    }
  }
  await save('login-agents-mobile')
  const showcase = page.locator('.login-showcase')
  await page.setViewportSize({ width: 320, height: 568 })
  for (const mode of ['Daily limit', 'Review each']) {
    await button(mode).click()
    assert.ok(await showcase.evaluate((el) => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth), mode + ' scrolls')
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await save('login-agent-review-mobile')
  await button('Show Privacy').click()
  await checkPrivacy()
  await save('login-privacy-mobile')
  await page.setViewportSize({ width: 320, height: 568 })
  await checkCarouselControls()
  assert.ok(await showcase.evaluate((el) => el.scrollWidth <= el.clientWidth))
  await page.setViewportSize({ width: 390, height: 844 })
  await button('Log in').click()
  assert.equal(await filter.inputValue(), 'rain')
  await filter.fill('')
  await checkLoginLink('Rainbow')
  await checkLoginLink('Continue with email')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await open('/login')
  await page.locator('.wallet-row img').first().waitFor()
  await page.evaluate(() => {
    window.ethereum = { request: window.recordWalletRequest }
    window.dispatchEvent(new Event('ethereum#initialized'))
  })
  await checkLoginLink('Browser wallet')
  await open('/login')
  await page.locator('.wallet-row img').first().waitFor()
  const providers = await page.locator('.wallet-row').evaluateAll((rows) =>
    rows
      .filter((row) => ['MetaMask', 'Rabby Wallet'].includes(row.getAttribute('aria-label')))
      .map((row) => ({
        name: row.getAttribute('aria-label'),
        src: row.querySelector('img').src,
      })),
  )
  for (const { name, src } of providers) {
    const response = await page.request.get(src)
    const icon = 'data:image/png;base64,' + (await response.body()).toString('base64')
    await page.evaluate(
      (info) => {
        window.dispatchEvent(
          new CustomEvent('eip6963:announceProvider', {
            detail: {
              info,
              provider: { request: window.recordWalletRequest },
            },
          }),
        )
      },
      { name, uuid: name, icon },
    )
  }
  await page.locator('.wallet-detected').nth(1).waitFor()
  assert.equal(await page.locator('.wallet-row').count(), 12)
  await save('login-detected')
  await page.setViewportSize({ width: 320, height: 568 })
  await page.locator('.wallet-row').first().locator('.wallet-detected').waitFor()
  assert.equal(await page.locator('.wallet-row bdi').nth(2).innerText(), 'Ambire')
  assert.ok(await page.locator('.wallet-list').evaluate((el) => el.scrollWidth <= el.clientWidth))
  await checkLoginLink('Rabby Wallet')

  // Direct navigation to the same demo also works.
  await page.setViewportSize({ width: 1440, height: 1000 })
  await open('/terminal')
  await page.getByRole('heading', { name: 'Wallet balance', exact: true }).waitFor()
  await save('wallet')
  await page.setViewportSize({ width: 390, height: 844 })
  await save('wallet-mobile')
  const walletBalance = page.locator('.wallet-total')
  const balance = async () => Number((await walletBalance.innerText()).replace(/[$,]/g, ''))
  const originalBalance = await balance()
  const walletDrawer = page.locator('.wallet-menu-dialog')
  const quickActions = walletDrawer.locator('.wallet-sidebar .wallet-quick-actions')
  for (const action of ['Send', 'Receive', 'Swap']) {
    await button('Open menu').click()
    await quickActions.getByRole('button', { name: action === 'Receive' ? 'Add funds' : action, exact: true }).click()
    if (action === 'Receive') {
      await page.locator('#wallet-funding').getByRole('button', { name: 'Receive funds' }).click()
    }
    await walletDrawer.waitFor({ state: 'hidden' })
    if (action === 'Receive') await button('Simulate deposit').click()
    if (action === 'Send') {
      await page.locator('#wa-recipient').fill('alice.eth')
      await page.locator('#wa-amount').fill('1000000')
      assert.ok(await button('Review').isDisabled())
    }
    await page.locator('#wa-amount').fill('0.1')
    await button('Review').click()
    await button('Simulate ' + action.toLowerCase()).click()
    await page.locator('.wallet-action[open]').waitFor({ state: 'detached' })
    // Privacy-aware fees use the sender’s ETH for the send and swap. Receiving is free.
    const expectedCost = action === 'Send' ? 321.689 + 0.04 : action === 'Swap' ? 0.16 : 0.04
    assert.ok(Math.abs(originalBalance - await balance() - expectedCost) < 0.011)
  }
  await open('/')
  await button('Explorer').waitFor()
  assert.equal(await page.locator('a[href^="/wallet"], a[href^="/terminal"]').count(), 0)
  await open('/terminal')
  await page.locator('.portfolio-entry').first().waitFor()
  assert.match(await page.locator('.portfolio-entry').first().innerText(), /0\.1 ETH/)
  await page.locator('.portfolio-activity a').click()
  await button('Filter').click()
  await button('Sent').click()
  await page.locator('.wallet-tx-description').first().click()
  await page.getByRole('dialog', { name: 'Sent ETH' }).getByText('alice.eth').waitFor()
  await button('Close').click()
  await button('Open menu').click()
  await link('Log out').click()
  await filter.waitFor()
  await open('/terminal')
  await page.locator('.portfolio-entry').first().waitFor()
  assert.match(await page.locator('.portfolio-entry').first().innerText(), /0\.42 ETH/)
  assert.deepEqual(walletRequests, [])
  await open('/')
  await page
    .getByRole('heading', {
      name: 'The platform for a neutral and uncensored internet', exact: true,
    })
    .waitFor()
  await save('home-mobile')
  await page.getByRole('textbox').click()
  await page.locator('.suggestions button').first().waitFor()
  await save('search-mobile')
  await page.keyboard.press('Escape')
  await conceptButton.click()
  await save('design-concept-mobile')
  await page.keyboard.press('Escape')
  await page.emulateMedia({ colorScheme: 'dark' })
  await open('/blocks')
  await rows.nth(19).waitFor()
  await save('blocks-mobile-dark')
  const drawer = page.getByRole('dialog', { name: 'Explorer navigation' })
  await button('Open menu').click()
  await drawer.waitFor()
  assert.equal(await drawer.locator('a[aria-current=page]').getAttribute('href'), '/blocks')
  assert.equal(await drawer.locator('a[href="/protocols"] small').innerText(), 'Decentralized finance on Ethereum and L2s')
  assert.equal(await drawer.getByRole('link', { name: 'Log in' }).getAttribute('href'), '/login')
  assert.equal(await drawer.getByText(/Ethereum docs|Network|Mainnet · Chain 1/).count(), 0)
  assert.equal(await drawer.locator('header :focus').count(), 0)
  assert.ok(await drawer.evaluate((node) => node === document.activeElement))
  await save('navigation-mobile')
  await page.keyboard.press('Escape')
  await drawer.waitFor({ state: 'hidden' })
  await page.getByRole('textbox').click()
  await page.locator('.suggestions button').first().waitFor()
  await save('search-footer-mobile')
  await page.keyboard.press('Escape')
  await page.mouse.move(180, 436)
  await page.mouse.wheel(0, 650)
  await rows.nth(24).waitFor()
  await button('Continue').waitFor()
  await save('blocks-scrolled')
  await page.setViewportSize({ width: 320, height: 568 })
  const previewButton = await conceptButton.boundingBox()
  const bar = await page.getByRole('search').boundingBox()
  assert.ok(previewButton && bar && previewButton.x >= 0 && previewButton.y >= 0)
  assert.ok(previewButton.x + previewButton.width <= 320 && previewButton.y + previewButton.height <= 568)
  assert.ok(
    previewButton.x >= bar.x + bar.width ||
      previewButton.x + previewButton.width <= bar.x ||
      previewButton.y >= bar.y + bar.height ||
      previewButton.y + previewButton.height <= bar.y,
  )
  await conceptButton.click()
  await concept.getByRole('button', { name: 'Close' }).click()
  await concept.waitFor({ state: 'hidden' })
  assert.deepEqual(errors, [])
} catch (e) {
  console.log(page.url(), errors, (await page.locator('body').innerText()).slice(0, 500))
  throw e
} finally {
  await browser.close()
}
