import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import test from 'node:test'
import live from '../api/live.ts'

const address = '0x' + '1'.repeat(40)
const hash = '0x' + '2'.repeat(64)

// Vite streams the body. Vercel's Node helper may already have parsed it.
async function request(url, { method = 'GET', parsed, stream = '' } = {}) {
  const req = Object.assign(Readable.from([stream]), {
    url,
    method,
    headers: { 'content-type': 'application/json' },
    body: parsed,
  })
  const headers = {}
  const res = {
    statusCode: 200,
    setHeader(key, value) {
      headers[key] = value
    },
    end(body) {
      this.data = JSON.parse(body)
    },
  }
  await live(req, res)
  assert.match(headers['Content-Type'], /^application\/json/)
  return { status: res.statusCode, cache: headers['Cache-Control'], data: res.data }
}

test('live API caches the head briefly and preserves historical and activity routes across rewrites', async (t) => {
  const block = { number: '0x0', hash, transactions: [{ hash }], timestamp: '0x7' }
  const fetch = t.mock.method(globalThis, 'fetch', async (_, options) => {
    const { id, method } = JSON.parse(options.body)
    return Response.json({ id, result: method === 'eth_blockNumber' ? '0x0' : block })
  })
  const history = await request('/api/live?path=recent&height=0')
  assert.equal(history.status, 200)
  assert.match(history.cache, /s-maxage=60$/)
  assert.equal(fetch.mock.callCount(), 1)
  const head = await request('/recent')
  assert.deepEqual(head.data, history.data)
  assert.match(head.cache, /s-maxage=4$/)
  const path = 'activity/0/0/' + hash
  const page = await request('/api/live?path=' + encodeURIComponent(path))
  assert.deepEqual(await request('/api/' + path), page)
  assert.deepEqual(page.data.transactions, [{ hash, timestamp: '0x7' }])
  assert.match(page.cache, /s-maxage=60$/)
})

test('Hegota activity, paging and receipt reads preserve the selected network across rewrites', async (t) => {
  const network = 'hegota-devnet-0'
  const tx = { hash, type: '0x6', frames: [{ mode: '0x3', data: '0x12' }] }
  const block = { number: '0x19de3', hash, timestamp: '0x6b33cab4', transactions: Array(21).fill(tx) }
  const receipt = { blockHash: hash, transactionHash: hash, payer: address, frameReceipts: [{ status: '0x1' }] }
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://rpc.hegota-devnet-0.ethpandaops.io')
    const { id, method, params } = JSON.parse(options.body)
    if (method === 'eth_getTransactionReceipt') return Response.json({ id, result: receipt })
    if (method === 'eth_getBlockReceipts') {
      assert.deepEqual(params, [hash])
      return Response.json({ id, result: [receipt] })
    }
    assert.equal(method, 'eth_getBlockByNumber')
    assert.deepEqual(params, ['latest', true])
    return Response.json({ id, result: block })
  })
  const clock = t.mock.method(Date, 'now', () => 1798564140000 - 1)
  const selection = await request('/api/live?path=hegota')
  assert.equal(selection.data, network)
  assert.match(selection.cache, /s-maxage=10$/)
  clock.mock.restore()
  const first = await request('/api/recent?network=' + network + '&activity=1')
  assert.equal(first.data.blocks.length, 1)
  assert.equal(first.data.transactions.length, 20)
  assert.deepEqual(first.data.transactions[0].frames, tx.frames)
  assert.equal(first.data.transactions[0].payer, address)
  const next = await request('/api/live?path=activity/105955/20/' + hash + '&network=' + network)
  assert.deepEqual(next.data.transactions, [{ ...tx, payer: address, timestamp: block.timestamp }])
  assert.equal(fetch.mock.callCount(), 2)
  const detail = await request('/api/live?path=rpc&network=' + network, {
    method: 'POST',
    parsed: { method: 'eth_getTransactionReceipt', params: [hash] },
  })
  assert.deepEqual(detail.data, receipt)
  assert.equal(detail.cache, 'no-store')
})

test('the address index receives the page cursor and each page has its own cache lifetime', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url.hostname, 'api.routescan.io')
    return Response.json({ items: [url.searchParams.get('next')] })
  })
  const path = 'address/' + address + '/transactions'
  const head = await request('/api/' + path + '?cursor=')
  const next = await request('/api/live?cursor=a_B-12&path=' + path)
  assert.deepEqual(head.data.items, [null])
  assert.deepEqual(next.data.items, ['a_B-12'])
  assert.match(head.cache, /s-maxage=15$/)
  assert.match(next.cache, /s-maxage=60$/)
})

test('only allowed read requests reach public RPCs and POST responses cannot be shared', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async (_, options) => {
    const { id, method } = JSON.parse(options.body)
    assert.equal(method, 'eth_chainId')
    return Response.json({ id, result: '0x1' })
  })
  const body = { method: 'eth_chainId', params: [] }
  const expected = { status: 200, cache: 'no-store', data: '0x1' }
  assert.deepEqual(await request('/api/live?path=rpc', { method: 'POST', parsed: body }), expected)
  assert.deepEqual(await request('/rpc', { method: 'POST', stream: JSON.stringify(body) }), expected)
  for (const input of [
    { parsed: { method: 'eth_sendTransaction', params: [{}] } },
    { parsed: { method: 'eth_getBlockReceipts', params: [hash] } },
    { parsed: { ...body, extra: 'x'.repeat(2048) } },
    { stream: '{bad' },
    { stream: JSON.stringify({ ...body, extra: '€'.repeat(1000) }) },
  ]) {
    const result = await request('/api/rpc', { method: 'POST', ...input })
    assert.equal(result.status, 400)
    assert.equal(result.cache, 'no-store')
  }
  assert.equal(fetch.mock.callCount(), 1)
})

test('contract token mode survives a rewrite and read results are never cached at the edge', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.startsWith('https://sourcify.dev/')) return new Response(null, { status: 404 })
    const { id, method, params } = JSON.parse(options.body)
    assert.equal(method, 'eth_call')
    assert.equal(params[0].data, '0x313ce567')
    return Response.json({ id, result: '0x' + '6'.padStart(64, '0') })
  })
  const path = '/api/live?path=contract/' + address + '&token=1'
  const metadata = await request(path)
  assert.equal(metadata.data.fallback, true)
  assert.match(metadata.cache, /s-maxage=60$/)
  const result = await request(path, { method: 'POST', parsed: { signature: 'decimals()', args: [] } })
  assert.deepEqual(result, { status: 200, cache: 'no-store', data: { values: ['6'] } })
})

test('invalid routes, snapshot routes and upstream failures never produce cacheable responses', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }))
  for (const path of [
    'recent?height=-1', 'markets', 'tokens', 'lend', 'token-stats', 'loop', 'live?path=recent&path=rpc',
    'recent?network=constructor', 'recent?network=', 'live?path=recent&network=https://example.org',
    'recent?network=mainnet&network=hegota-devnet-0', 'address/' + address + '/holdings?network=hegota-devnet-1',
  ]) {
    const response = await request('/api/' + path)
    assert.equal(response.status, 400)
    assert.equal(response.cache, 'no-store')
  }
  assert.equal(fetch.mock.callCount(), 0)
  const failure = await request('/api/address/' + address + '/holdings')
  assert.equal(failure.status, 502)
  assert.equal(failure.cache, 'no-store')
  assert.match(failure.data.error, /Routescan/)
})
