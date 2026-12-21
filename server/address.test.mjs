import test from 'node:test'
import assert from 'node:assert/strict'

const id = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'

test('address requests cannot change the upstream path, query or host', async (t) => {
  const { addressData } = await import('./address.ts?validate')
  const mock = t.mock.method(globalThis, 'fetch', () => {
    throw Error('Unexpected request')
  })
  for (const args of [
    ['https://example.com', 'holdings'],
    [id + '/other', 'holdings'],
    [id, '../transactions'],
    [id, 'holdings', 'next&limit=99'],
    [id, 'transactions', 'x'.repeat(1025)],
  ])
    await assert.rejects(addressData(...args), /Invalid|Unsupported/)
  assert.equal(mock.mock.callCount(), 0)
})

test('duplicate address reads coalesce and preserve next-page tokens', async (t) => {
  const { addressData } = await import('./address.ts?cache')
  const mock = t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url.origin, 'https://api.routescan.io')
    assert.equal(url.pathname, '/v2/network/mainnet/evm/1/erc20-transfers')
    assert.equal(url.searchParams.get('tokenAddress'), id.toLowerCase())
    assert.equal(url.searchParams.get('next'), 'abc-123')
    return Response.json({ items: [], link: { nextToken: 'foo_456' } })
  })
  const read = (address) => addressData(address, 'transfers', 'abc-123')
  await Promise.all([read(id), read(id.toLowerCase())])
  assert.deepEqual(await read(id), { items: [], next: 'foo_456' })
  assert.equal(mock.mock.callCount(), 1)
})

test('a rate-limited response pauses all address feeds', async (t) => {
  const { addressData } = await import('./address.ts?backoff')
  const mock = t.mock.method(
    globalThis,
    'fetch',
    async () =>
      new Response(null, {
        status: 429,
        headers: { 'Retry-After': '60' },
      }),
  )
  await assert.rejects(addressData(id, 'transactions'), /free limit/)
  await assert.rejects(addressData(id, 'holdings'), /free limit/)
  assert.equal(mock.mock.callCount(), 1)
})
