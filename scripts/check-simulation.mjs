import assert from 'node:assert/strict'
import { namehash } from 'ethers/hash'
import { catalog } from '../src/catalog.ts'

const address = '0x' + '1'.repeat(40)
const peer = '0x' + '2'.repeat(40)
const name = 'example.eth'
const node = namehash(name).slice(2)
const resolver = '0x' + '3'.repeat(40)
const usdc = catalog.find(t => t.symbol === 'USDC').address
const word = n => BigInt(n).toString(16).padStart(64, '0')

export async function checkSimulation(page, origin) {
  const api = url => url.origin === origin && url.pathname.startsWith('/api/')
  // Only mock supported reads. Let the production guard catch anything else.
  async function mock(route) {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.method() === 'POST' && path === '/api/rpc') {
      const { method, params: [target] } = request.postDataJSON()
      const answer = n => route.fulfill({ json: '0x' + word(n) })
      if (method === 'eth_getBalance' && target === address) return answer(2n * 10n ** 18n)
      if (method !== 'eth_call') return route.fallback()
      const { data, to } = target
      if (data === '0x0178b8bf' + node && to === '0x00000000000c2e074ec69a0dfb2997ba6c7d2e1e') return answer(resolver)
      if (data === '0x3b3b57de' + node && to === resolver) return answer(address)
      if (data === '0x70a08231' + word(address)) return answer(to === usdc ? 20_000_000 : 0)
    }
    if (request.method() === 'GET') {
      const transfer = { timestamp: '2026-09-01T15:00:00Z', from: peer, to: address, status: true }
      const account = '/api/address/' + address
      if (path === account + '/transactions') {
        return route.fulfill({ json: { items: [{ ...transfer, value: '1000000000000000000' }] } })
      }
      if (path === account + '/activity-transfers') {
        return route.fulfill({ json: { items: [{ ...transfer, tokenAddress: usdc, amount: '9000000' }] } })
      }
    }
    return route.fallback()
  }

  const button = label => page.getByRole('button', { name: label, exact: true })
  const headerActions = page.locator('.wallet-header-actions')
  const quickAction = label => headerActions.getByRole('button', { name: label, exact: true })
  const dialog = page.getByRole('dialog')
  const login = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('ethereum.demo-wallet.v1')))
  async function start(input) {
    await button('Explore any account').click()
    await dialog.getByLabel('Ethereum address or ENS name').fill(input)
    await button('Start simulation').click()
    await page.waitForURL(origin + '/terminal')
    await button('Switch account').getByText('Simulating').waitFor()
    await headerActions.getByRole('button', { name: 'Copy ' + address, exact: true }).waitFor()
    await quickAction('Add test funds').waitFor()
    assert.equal(await quickAction('Add funds').count(), 0)
    const title = input === address ? '0x1111…1111' : name
    assert.equal(await page.locator('.wallet-page-title h1').innerText(), title)
    assert.equal(await page.locator('.simulation-info h2').innerText(), title)
    assert.equal(await page.locator('.simulation-info a[href^="/address/"]').getAttribute('href'), '/address/' + address)
  }
  async function checkBalance(token, quantity) {
    await page.getByRole('button', { name: new RegExp('^' + token + ' on Ethereum mainnet,') }).click()
    await dialog.getByText(quantity, { exact: true }).waitFor()
    await button('Close').click()
  }

  await page.route(api, mock)
  try {
    await start(address)
    await page.waitForFunction(() => sessionStorage.getItem('ethereum.demo-wallet.v1'))
    const original = await login()
    // Historical transfers must not be added to balances fetched at the latest block.
    await checkBalance('Ethereum', '2 ETH')
    await checkBalance('USD Coin', '20 USDC')
    await button('Received ETH').waitFor()
    await button('Received USDC').click()
    await dialog.getByText('Onchain').waitFor()
    await dialog.getByText('9 USDC').waitFor()
    await button('Close').click()
    await quickAction('Send').click()
    await dialog.getByLabel('Token', { exact: true }).selectOption('USDC')
    await dialog.getByLabel('To', { exact: true }).fill(peer)
    await dialog.getByLabel('You send').fill('3')
    await button('Review').click()
    await button('Simulate send').click()
    const sent = button('Simulated · Sent USDC')
    await sent.waitFor()
    await page.reload()
    await sent.click()
    await dialog.getByText('Simulated', { exact: true }).waitFor()
    await dialog.getByText('3 USDC').waitFor()
    await button('Close').click()
    await checkBalance('USD Coin', '16.95 USDC')
    await button('End simulation').click()
    await button('Switch account').filter({ hasText: 'atlas.eth' }).waitFor()
    assert.deepEqual(await login(), original)

    await page.goto(origin + '/login')
    await start(name)
    await checkBalance('USD Coin', '20 USDC')
    assert.equal(await sent.count(), 0)
    await page.goto(origin + '/terminal/protocols/cowswap')
    await quickAction('Add test funds').waitFor()
    const message = page.getByRole('textbox', { name: 'Message' })
    await message.fill('Swap 1 ETH for USDC')
    await message.press('Enter')
    await button('Propose swap').click()
    await page.getByRole('link', { name: 'View proposal' }).click()
    await page.getByRole('dialog', { name: 'Review swap' }).waitFor()
    assert.equal(await button('Sign').count(), 0)
    await button('Simulate').click()
    await button('History').click()
    await button('Simulated · Swapped ETH → USDC').waitFor()
    await button('End simulation').click()
    await button('Switch account').filter({ hasText: 'atlas.eth' }).waitFor()
    assert.deepEqual(await login(), original)
    console.log('Address and ENS simulations verified with mocked mainnet reads.')
  } finally {
    await page.unroute(api, mock)
  }
}
