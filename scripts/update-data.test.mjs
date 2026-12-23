import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { catalog, l2Stocks } from '../src/catalog.ts'
import { auditVenues, collectData, publishData } from './update-data.mjs'

test('venue audit distinguishes shared TVL candidates from missing source metrics', () => {
  const rows = [
    { slug: 'options', tvl: 100, openInterest: 70 },
    { slug: 'perps', tvl: null, openInterest: 20 },
    { slug: 'zero', tvl: 0 },
  ]
  const metrics = { interestBySlug: new Map([['options', 70], ['perps', 20], ['unmatched', 9]]) }
  const audit = auditVenues(rows, metrics, new Map(rows.map(({ slug }) => [slug, 'venue'])))
  assert.deepEqual(audit.split, [{ parent: 'venue', missing: ['perps'] }])
  assert.deepEqual(audit.gaps, [{ slug: 'unmatched', feed: 'interestBySlug', value: 9 }])
  assert.equal(rows[1].tvl, null)
})

const tokens = [...catalog, ...l2Stocks]
const ids = [...tokens.map((token) => (token.chain ?? 'ethereum') + ':' + token.address), 'coingecko:ethereum']
const categories = ['Dexs', 'Lending', 'Derivatives', 'Prediction Market', 'NFT Marketplace']

function fixture({ hostname, pathname, searchParams }) {
  if (hostname === 'coins.llama.fi') {
    const value = pathname.startsWith('/prices/') ? { price: 4 } : 1
    return { coins: Object.fromEntries(ids.map((id) => [id, value])) }
  }
  if (hostname === 'stablecoins.llama.fi') {
    return {
      peggedAssets: [
        { symbol: 'USDC', pegType: 'peggedUSD', chainCirculating: { Ethereum: {} }, circulating: { peggedUSD: 20 } },
      ],
    }
  }
  if (hostname === 'api.coingecko.com')
    return [{ id: 'usd-coin', symbol: 'usdc', market_cap: 100, circulating_supply: 25 }]
  if (pathname === '/protocols') {
    return tokens.map(({ name, address, symbol }, i) => ({
      name,
      address,
      slug: symbol.toLowerCase(),
      category: categories[i % categories.length],
      logo: 'https://icons.llamao.fi/protocols/test.png',
      chainTvls: { Ethereum: 100, Base: 10 },
      mcap: i === 0 ? -1 : 999,
      extra: 'unpublished',
    }))
  }
  if (pathname === '/pools') {
    return {
      data: [
        {
          pool: 'aa70268e-4b52-42bf-a116-608b370f9501',
          chain: 'Ethereum',
          project: 'usdc',
          symbol: 'USDC',
          tvlUsd: 10,
          apy: 1,
          apyBase: 0,
          volumeUsd1d: 77,
          underlyingTokens: [catalog[0].address],
        },
        { pool: '71b34441-5a46-431b-a9b3-8c081cd0d74c', chain: 'Ethereum', apyBase: 2 },
      ],
    }
  }
  if (pathname === '/v1/projects')
    return [{ name: 'Base', id: 'base', layer: 'layer2', isArchived: false, isUnderReview: false, stage: 'Stage 1' }]
  if (pathname === '/v2/chains') return [
    { name: 'Ethereum', tvl: 100 },
    { name: 'Base', tvl: 20 },
    { name: 'Optimism', tvl: 10 },
    { name: 'Scroll', tvl: 0 },
    { name: 'Solana', tvl: 300 },
  ]
  if (pathname.startsWith('/v2/metrics/')) {
    const category = searchParams.get('category')
    const slug = pathname.endsWith('/dexs') ? (category ? 'weth' : 'usdc')
      : category === 'interest-rate-derivatives' ? 'reth'
      : category === 'options' || pathname.endsWith('/options') ? 'link'
      : 'eurc'
    return { protocols: [{ slug, breakdown24h: { ethereum: { spot: 5 }, base: { spot: 1 } } }] }
  }
  throw new Error('Unexpected feed ' + pathname)
}

function mockFeeds(t, override) {
  return t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input)
    const data = fixture(url)
    return override?.(url, data) ?? Response.json(data)
  })
}

function tempDir(t) {
  const parent = mkdtempSync(join(tmpdir(), 'snapshot-test-'))
  t.after(() => rmSync(parent, { recursive: true, force: true }))
  return join(parent, 'data')
}

test('one request per feed builds a complete set of public snapshots with matching checksums', async (t) => {
  const request = mockFeeds(t)
  const dir = tempDir(t)
  publishData(dir, await collectData())
  assert.equal(request.mock.callCount(), 17)
  assert.equal(new Set(request.mock.calls.map((c) => c.arguments[0])).size, 17)
  const read = (name) => readFileSync(join(dir, name), 'utf8')
  const { updatedAt, files } = JSON.parse(read('manifest.json'))
  assert.equal(new Date(updatedAt).toISOString(), updatedAt)
  assert.equal(Object.keys(files).length, 8)
  for (const [name, info] of Object.entries(files)) {
    const json = read(name)
    assert.equal(info.bytes, Buffer.byteLength(json))
    assert.equal(info.sha256, createHash('sha256').update(json).digest('hex'))
    assert.ok(!json.includes('unpublished'))
    const data = JSON.parse(json)
    if (name !== 'token-stats.json') assert.equal(data.updatedAt, updatedAt)
  }
  assert.equal(JSON.parse(read('tokens.json')).rows[0].mcap, 80)
  assert.deepEqual(JSON.parse(read('token-stats.json'))[catalog[0].address], { mcap: 100, volume: 77 })
  assert.deepEqual(JSON.parse(read('lend.json')), { updatedAt, apy: 0, morphoApy: 2 })
  const { chains } = JSON.parse(read('markets-chains.json'))
  assert.deepEqual(Object.keys(chains), JSON.parse(read('markets-all.json')).groups.all)
  assert.equal(chains.Base.tvl, 20)
  assert.equal(chains.Base.volume24h, 1)
  assert.equal(chains.Base.openInterest, 3)
  assert.equal(chains.Base.pools.length, 0)
  assert.ok(chains.Base.protocols.every((p) => p.mainnet === null && p.tvl === 10 && p.l2 === 10))
  assert.equal(chains.Scroll.tvl, 0)
  assert.equal(chains.Scroll.volume24h, null)
  assert.equal(chains.Scroll.count, 0)
  assert.equal(chains.Arbitrum.tvl, null)
  for (const stage of ['all', '0', '1', '2']) {
    const data = JSON.parse(read('markets-' + stage + '.json'))
    assert.equal(data.stage, stage)
    assert.equal(data.tvl, 100)
    assert.deepEqual(data.chainTvls, { Ethereum: 100, Base: 20, 'OP Mainnet': 10, Scroll: 0 })
    assert.equal(data.combined.tvl, { all: 130, 0: 120, 1: 120, 2: 100 }[stage])
  }
  publishData(dir, await collectData())
  assert.equal(request.mock.callCount(), 34)
  assert.deepEqual(readdirSync(join(dir, '..')), ['data'])
})

test('a coverage drop, failed write or unrelated file preserves the previous set', async (t) => {
  mockFeeds(t)
  const dir = tempDir(t)
  const data = await collectData()
  publishData(dir, data)
  const truncated = structuredClone(data)
  truncated.manifest.coverage['protocols-all'] = 1
  assert.throws(() => publishData(dir, truncated), /coverage dropped/)
  const bad = structuredClone(data)
  bad.contents['lend.json'] = undefined
  assert.throws(() => publishData(dir, bad), TypeError)
  writeFileSync(join(dir, 'other.txt'), 'keep')
  assert.throws(() => publishData(dir, data), /Unrecognized file/)
  assert.deepEqual(readdirSync(join(dir, '..')), ['data'])
  for (const [name, text] of Object.entries(data.contents)) assert.equal(readFileSync(join(dir, name), 'utf8'), text)
  assert.equal(readFileSync(join(dir, 'other.txt'), 'utf8'), 'keep')
})

for (const [path, replace, expected] of [
  ['/protocols', () => [], /no usable rows/],
  ['/v2/metrics/options', () => ({ protocols: [] }), /no usable rows/],
  ['/v2/metrics/open-interest', (data) => {
    data.protocols[0].slug += '-missing'
    return data
  }, /Open interest missing/],
  ['/v1/projects', () => [], /Unexpected ETHBEAT/],
  ['/pools', (d) => ({ data: d.data.slice(0, 1) }), /Missing USDC/],
  ['/prices/', (d) => ({ coins: { ...d.coins, [ids[0]]: { price: '4' } } }), /Missing quote/],
  ['/percentage/', () => ({ coins: { [ids[0]]: 1 } }), /Missing quote/],
]) {
  test('refuses incomplete or malformed feed ' + path, async (t) => {
    mockFeeds(t, (url, data) => url.pathname.startsWith(path) ? Response.json(replace(data)) : undefined)
    await assert.rejects(collectData(), expected)
  })
}

test('a failed stage lookup aborts the refresh even after a successful run', async (t) => {
  let offline = false
  mockFeeds(t, (url) => {
    if (offline && url.pathname === '/v1/projects') return new Response(null, { status: 403 })
  })
  await collectData()
  offline = true
  await assert.rejects(collectData(), /api.ethbeat.org.*HTTP 403/)
})

test('rate limits stop the refresh without retrying the affected feed', async (t) => {
  const request = mockFeeds(t, (url) => url.pathname === '/protocols' ? new Response(null, { status: 429 }) : undefined)
  await assert.rejects(collectData(), /HTTP 429/)
  assert.equal(request.mock.calls.filter((c) => c.arguments[0].endsWith('/protocols')).length, 1)
})
