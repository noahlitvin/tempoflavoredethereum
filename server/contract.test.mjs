import assert from 'node:assert/strict'
import test from 'node:test'

const usdc = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
const weth = '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2'
const target = '0x43506849D7C04F9138D1A2050bbF3A0c054402dd'
const abi = [
  { name: 'symbol', type: 'function', inputs: [], outputs: [{ type: 'string' }], stateMutability: 'view' },
]
const empty = { abi: [], source: null, link: null }
const verified = { chainId: '1', address: weth, match: 'match', proxyResolution: { isProxy: false }, abi }

test('verified mainnet lookups constrain the URL, coalesce and cache results', async (t) => {
  const { contract } = await import('./contract.ts?lookup')
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json(verified))
  await assert.rejects(contract(weth + '/other'), /Invalid/)
  await assert.rejects(contract('https://example.org'), /Invalid/)
  const [result, duplicate] = await Promise.all([contract(weth), contract(weth)])
  assert.deepEqual(duplicate, result)
  assert.deepEqual(await contract(weth), result)
  assert.deepEqual(result.abi, abi)
  assert.equal(result.source, 'Sourcify')
  assert.equal(result.link, 'https://repo.sourcify.dev/1/' + weth)
  assert.equal(mock.mock.callCount(), 1)
  const [url, options] = mock.mock.calls[0].arguments
  assert.equal(url, 'https://sourcify.dev/server/v2/contract/1/' + weth + '?fields=abi,proxyResolution')
  assert.equal(options.redirect, 'error')
  assert.ok(options.signal instanceof AbortSignal)
})

test('USDC uses the verified implementation interface, never the proxy management ABI', async (t) => {
  const { contract } = await import('./contract.ts?usdc')
  const mock = t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.includes(usdc)) {
      return Response.json({
        ...verified,
        address: usdc,
        abi: [{ type: 'function', name: 'upgradeTo' }],
        proxyResolution: { isProxy: true, implementations: [{ address: target }] },
      })
    }
    return Response.json({ ...verified, address: target, match: 'exact_match' })
  })
  const result = await contract(usdc)
  assert.deepEqual(result.abi, abi)
  assert.equal(result.implementation, target.toLowerCase())
  assert.equal(result.link, 'https://repo.sourcify.dev/1/' + target.toLowerCase())
  assert.deepEqual((await contract(target)).abi, abi)
  assert.equal(mock.mock.callCount(), 2)
})

test('unverified, inconsistent and ambiguous records do not advertise a verified ABI', async (t) => {
  const bad = [
    { match: null },
    { chainId: '10' },
    { address: usdc },
    { abi: [null] },
    { proxyResolution: { isProxy: true, implementations: [{ address: 'https://example.org' }] } },
    { proxyResolution: { isProxy: true, implementations: [{ address: target }, { address: usdc }] } },
  ]
  for (const [i, fields] of bad.entries()) {
    const { contract } = await import('./contract.ts?bad=' + i)
    const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({ ...verified, ...fields }))
    assert.deepEqual(await contract(weth), empty)
    assert.equal(mock.mock.callCount(), 1)
    mock.mock.restore()
  }
})

test('rate limits pause unrelated ABI requests and transport failures degrade to an empty ABI', async (t) => {
  const { contract } = await import('./contract.ts?retry')
  const mock = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(null, { status: 429, headers: { 'retry-after': '120' } }),
  )
  assert.deepEqual(await contract(weth), empty)
  assert.deepEqual(await contract(usdc), empty)
  assert.equal(mock.mock.callCount(), 1)
  mock.mock.restore()
  const timeout = await import('./contract.ts?timeout')
  t.mock.method(globalThis, 'fetch', async () => {
    throw Error('Timeout')
  })
  assert.deepEqual(await timeout.contract(weth), empty)
})
