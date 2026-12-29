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

test('same-height blocks and their inferred headers stay on their own network', async (t) => {
  const { calls, rpc } = await fixture(t, (_, i) => ({ transactions: [{ hash: String(i) }] }))
  const networks = ['mainnet', 'hegota-devnet-0', 'hegota-devnet-1']
  const blocks = (full) => Promise.all(networks.map((network) => rpc('eth_getBlockByNumber', ['0x5', full], network)))
  assert.deepEqual((await blocks(true)).map((b) => b.transactions[0].hash), ['1', '2', '3'])
  assert.deepEqual((await blocks(false)).map((b) => b.transactions[0]), ['1', '2', '3'])
  assert.equal(calls.length, 3)
  assert.equal(calls[1].url, 'https://rpc.hegota-devnet-0.ethpandaops.io')
  assert.equal(calls[2].url, 'https://rpc.hegota-devnet-1.ethpandaops.io')
})

test('a devnet failure never retries on another chain', async (t) => {
  const { calls, rpc } = await fixture(t, () => new Response(null, { status: 503 }))
  await assert.rejects(rpc('eth_chainId', [], 'hegota-devnet-1'), /Could not read/)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://rpc.hegota-devnet-1.ethpandaops.io')
})

test('Hegota waits for the fork time and a post-fork head before switching devnets', async (t) => {
  const fork = 1798564140
  const { hegotaNetwork, calls } = await fixture(t, (_, i) => ({ timestamp: '0x' + (fork - 2 + i).toString(16) }))
  let now = fork * 1000 - 1
  t.mock.method(Date, 'now', () => now)
  assert.equal(await hegotaNetwork(), 'hegota-devnet-0')
  assert.equal(calls.length, 0)
  now++
  assert.equal(await hegotaNetwork(), 'hegota-devnet-0')
  now += 5000
  assert.equal(await hegotaNetwork(), 'hegota-devnet-1')
  assert.equal(calls.length, 2)
  for (const call of calls) {
    assert.equal(call.url, 'https://rpc.hegota-devnet-1.ethpandaops.io')
    assert.equal(call.method, 'eth_getBlockByNumber')
    assert.deepEqual(call.params, ['latest', false])
  }
})

test('incomplete devnet frame data retries on the same network before caching', async t => {
  const network = 'hegota-devnet-0'
  const sparse = { type: '0x6', hash: 'tx' }
  const full = { ...sparse, frames: [{ mode: '0x3' }] }
  const { calls, rpc } = await fixture(t, (_, i) => i === 1 ? sparse : full)
  const read = () => rpc('eth_getTransactionByHash', ['tx'], network)
  assert.deepEqual(await read(), full)
  assert.deepEqual(await read(), full)
  assert.equal(calls.length, 2)
  assert.equal(calls[0].url, calls[1].url)
})

test('persistent partial frame receipts remain inspectable and retriable', async t => {
  const sparse = { type: '0x6', status: '0x1' }
  const full = { ...sparse, payer: 'account', frameReceipts: [{ status: '0x0' }] }
  const { calls, rpc } = await fixture(t, (_, i) => i <= 2 ? sparse : full)
  const read = () => rpc('eth_getTransactionReceipt', ['tx'], 'hegota-devnet-1')
  assert.deepEqual(await read(), sparse)
  assert.deepEqual(await read(), full)
  assert.equal(calls.length, 3)
})
