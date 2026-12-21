import test from 'node:test'
import assert from 'node:assert/strict'

// Fresh module per test isolates provider cooldowns, cache and in-flight reads.
async function fixture(t, respond) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    const query = JSON.parse(body)
    calls.push({ url, ...query })
    const result = respond(query, calls.length)
    if (result instanceof Response) return result
    return Response.json({ id: query.id, jsonrpc: '2.0', result })
  })
  return { calls, ...(await import('./rpc.ts?' + encodeURIComponent(t.name))) }
}

test('coalesces parallel reads and caches successful results by parameters', async (t) => {
  const { calls, rpc } = await fixture(t, () => '0x1')
  const read = () => rpc('eth_getBalance', ['0xab', 'latest'])
  assert.deepEqual(await Promise.all([read(), read()]), ['0x1', '0x1'])
  assert.equal(await read(), '0x1')
  await rpc('eth_getBalance', ['0xab', 'finalized'])
  assert.equal(calls.length, 2)
})

test('backs off after HTTP 429 and skips malformed provider responses', async (t) => {
  const { calls, rpc } = await fixture(t, (_, i) => {
    if (i === 1) return new Response(null, { status: 429, headers: { 'Retry-After': '60' } })
    if (i === 2) return new Response('<html>')
    return '0x123'
  })
  assert.equal(await rpc('eth_blockNumber'), '0x123')
  assert.equal(new Set(calls.map((c) => c.url)).size, 3)
  await rpc('eth_gasPrice')
  await rpc('eth_chainId')
  assert.ok(calls.slice(2).every((c) => c.url !== calls[0].url && c.url !== calls[1].url))
})

test('surfaces execution reverts without retrying other nodes', async (t) => {
  const { calls, rpc } = await fixture(t, ({ id }) => Response.json({ id, error: { code: 3 } }))
  await assert.rejects(rpc('eth_call'), /reverted/)
  assert.equal(calls.length, 1)
})

test('does not cache null transaction lookups', async (t) => {
  const { rpc } = await fixture(t, (_, i) => (i === 1 ? null : { hash: '0x1' }))
  assert.equal(await rpc('eth_getTransactionByHash', ['0x1']), null)
  assert.deepEqual(await rpc('eth_getTransactionByHash', ['0x1']), { hash: '0x1' })
})

test('paged blocks stop at genesis and empty heads fall back to previous txs', async (t) => {
  const { recent, calls } = await fixture(t, ({ params: [number, full] }) => {
    const height = Number(number)
    const hashes = height === 1 ? Array.from({ length: 23 }, (_, i) => '0x' + i.toString(16)) : []
    return {
      number,
      hash: height,
      parentHash: height - 1,
      timestamp: number,
      transactions: full ? hashes.map((hash) => ({ hash })) : hashes,
    }
  })
  const { blocks, transactions } = await recent(2)
  assert.deepEqual(
    blocks.map((b) => b.transactionCount),
    [0, 23, 0],
  )
  assert.ok(blocks.every((b) => !('transactions' in b)))
  assert.equal(transactions.length, 20)
  assert.equal(transactions[0].timestamp, '0x1')
  assert.equal(calls.length, 4)
})

test('rejects an inconsistent chain and invalidates conflicting headers', async (t) => {
  const { recent, calls } = await fixture(t, ({ params: [number] }, i) => ({
    number,
    hash: Number(number),
    parentHash: i <= 2 ? 5 : 0,
    transactions: [],
  }))
  await assert.rejects(recent(1), /disagree/)
  assert.equal((await recent(1)).blocks.length, 2)
  assert.equal(calls.length, 4)
})

test('activity continues by offset within a pinned block and rejects reorgs', async (t) => {
  const { activityPage, calls } = await fixture(t, () => ({
    number: '0x10',
    hash: 'expected',
    timestamp: '0x11',
    transactions: Array.from({ length: 53 }, (_, i) => ({ hash: String(i) })),
  }))
  const second = await activityPage(16, 20, 'expected')
  const third = await activityPage(16, 40, 'expected')
  assert.equal(second.blocks[0].transactionCount, 53)
  assert.equal(second.transactions[0].hash, '20')
  assert.equal(second.transactions.at(-1).hash, '39')
  assert.equal(third.transactions.length, 13)
  assert.equal(third.transactions[0].timestamp, '0x11')
  await assert.rejects(activityPage(16, 0, 'orphaned'), /chain changed/)
  assert.equal(calls.length, 1)
})
