import assert from 'node:assert/strict'
import test from 'node:test'
import { loadNetworkMetrics } from './network-metrics.ts'
import { ethereumL2s } from './ethereum-l2s.ts'
import { marketSource } from './market-fixtures.mjs'

test('metrics use one feed per measure and only the selected chain breakdowns', async (t) => {
  const venue = {
    name: 'Exchange',
    slug: 'exchange',
    total24h: 1100,
    breakdown24h: {
      ethereum: { spot: 3, other: 7 },
      optimism: { spot: 12 },
      base: { spot: 20 },
      polygon: { spot: 1058 },
    },
  }
  const chains = [
    { name: 'Ethereum', tvl: 100 },
    { name: 'OP Mainnet', tvl: 32 },
    { name: 'Optimism', tvl: 0 },
    { name: 'Base', tvl: 5 },
    { name: 'Polygon', tvl: 1000 },
  ]
  const metrics = {
    dexs: [venue, venue, { ...venue, protocolType: 'parent', slug: 'parent' }],
    'open-interest': [
      venue,
      { name: 'Second', slug: 'second', breakdown24h: { arbitrum: { perps: 50 } } },
      { name: 'Inactive', slug: 'inactive', breakdown24h: { ethereum: { perps: 0 } } },
      { name: 'Missing', slug: 'missing', breakdown24h: null },
    ],
  }
  const mock = t.mock.fn(marketSource({ chains, metrics }))
  const { scope, chainTvls } = await loadNetworkMetrics(mock)
  assert.deepEqual(chainTvls, { Ethereum: 100, 'OP Mainnet': 32, Base: 5 })
  const mainnet = scope(new Set())
  const combined = scope(ethereumL2s)
  assert.equal(mock.mock.callCount(), 10)
  assert.deepEqual(mainnet, {
    tvl: 100,
    volume24h: 10,
    transfers: new Map(),
    volumes: new Map([['exchange', 10]]),
    derivativeVolumes: new Map(),
    predictionVolumes: new Map(),
    openInterest: 10,
    interestBySlug: new Map([
      ['exchange', 10],
      ['inactive', 0],
    ]),
  })
  assert.deepEqual(combined, {
    tvl: 137,
    volume24h: 42,
    transfers: new Map(),
    volumes: new Map([['exchange', 42]]),
    derivativeVolumes: new Map(),
    predictionVolumes: new Map(),
    openInterest: 92,
    interestBySlug: new Map([
      ['exchange', 42],
      ['second', 50],
      ['inactive', 0],
    ]),
  })
})

test('missing metrics stay distinct from a reported zero', async () => {
  const metrics = { dexs: [{ slug: 'venue', breakdown24h: { base: { spot: 0 } } }] }
  const { scope } = await loadNetworkMetrics(marketSource({ metrics }))
  const mainnet = scope(new Set())
  const combined = scope(ethereumL2s)
  assert.deepEqual(mainnet, {
    tvl: null,
    volume24h: null,
    volumes: new Map(),
    derivativeVolumes: new Map(),
    predictionVolumes: new Map(),
    transfers: new Map(),
    openInterest: null,
    interestBySlug: new Map(),
  })
  assert.equal(combined.volume24h, 0)
  assert.equal(combined.volumes.get('venue'), 0)
})

test('changing L2 stages reuses chain figures and resolves adapter aliases', async (t) => {
  const chains = [
    { name: 'Ethereum', tvl: 20 },
    { name: 'OP Mainnet', tvl: 10 },
    { name: 'Optimism', tvl: 0 },
    { name: 'World Chain', tvl: 15 },
    { name: 'zkSync Era', tvl: 7 },
  ]
  const venue = {
    slug: 'dex',
    name: 'Exchange',
    breakdown24h: {
      ethereum: { spot: 1 },
      optimism: { spot: 2 },
      wc: { spot: 4 },
      era: { spot: 8 },
    },
  }
  const metrics = { dexs: [venue], 'open-interest': [venue] }
  const mock = t.mock.fn(marketSource({ chains, metrics }))
  const { scope, chainTvls } = await loadNetworkMetrics(mock)
  assert.deepEqual(chainTvls, { Ethereum: 20, 'OP Mainnet': 10, 'World Chain': 15, 'ZKsync Era': 7 })
  const all = scope(ethereumL2s)
  const op = scope(new Set(['OP Mainnet', 'World Chain']))
  const zk = scope(new Set(['ZKsync Era']))
  const mainnet = scope(new Set())
  assert.equal(mock.mock.callCount(), 10)
  assert.equal(mainnet.tvl, 20)
  assert.equal(mainnet.volume24h, 1)
  assert.equal(all.tvl, 52)
  assert.equal(all.volume24h, 15)
  assert.equal(op.tvl, 45)
  assert.equal(op.volume24h, 7)
  assert.equal(op.openInterest, 7)
  assert.equal(op.interestBySlug.get('dex'), 7)
  assert.equal(zk.tvl, 27)
  assert.equal(zk.openInterest, 9)
})

test('perps, options and interest-rate markets reconcile by venue without overlapping open interest', async () => {
  const venue = (slug, amount) => ({ slug, breakdown24h: { derive_v3: { amount } } })
  const metrics = {
    'open-interest': [venue('perps', 7)],
    'open-interest?category=options': [venue('options', 9)],
    'open-interest?category=interest-rate-derivatives': [venue('rate', 6)],
    'derivatives?category=interest-rate-derivatives': [venue('rate', 8)],
  }
  const { scope } = await loadNetworkMetrics(marketSource({ metrics }))
  assert.equal(scope(new Set()).openInterest, null)
  const all = scope(ethereumL2s)
  assert.equal(all.openInterest, 22)
  assert.deepEqual(Object.fromEntries(all.interestBySlug), { perps: 7, options: 9, rate: 6 })
  assert.equal(all.derivativeVolumes.get('rate'), 8)
  metrics['open-interest'].push(venue('options', 9))
  await assert.rejects(loadNetworkMetrics(marketSource({ metrics })), /Overlapping open interest/)
})

test('perps and options use selected-chain notional volume, separate from DEX trades', async () => {
  const metrics = {
    derivatives: [
      { slug: 'venue', breakdown24h: { ethereum: { perps: 12 }, base: { perps: 3 } } },
      { slug: 'inactive', breakdown24h: { ethereum: { perps: 0 } } },
    ],
    'options?dataType=dailyNotionalVolume': [
      { slug: 'venue', breakdown24h: { ethereum: { options: 4 }, arbitrum: { options: 40 } } },
      { slug: 'options-only', breakdown24h: { base: { options: 9 } } },
    ],
  }
  const { scope } = await loadNetworkMetrics(marketSource({ metrics }))
  const mainnet = scope(new Set())
  const combined = scope(new Set(['Base']))
  assert.equal(mainnet.derivativeVolumes.get('venue'), 16)
  assert.equal(mainnet.derivativeVolumes.get('inactive'), 0)
  assert.equal(mainnet.derivativeVolumes.get('options-only'), undefined)
  assert.equal(combined.derivativeVolumes.get('venue'), 19)
  assert.equal(combined.derivativeVolumes.get('options-only'), 9)
  assert.equal(combined.volume24h, null)
  assert.equal(combined.volumes.size, 0)
})

test('bridge volume counts a transfer once and omits ambiguous routes', async () => {
  const route = { ethereum: { sent: 5 }, arbitrum: { received: 5 } }
  const bridges = [
    { slug: 'two', total24h: 13, totalLastFullDay: 5, breakdown24h: route },
    { slug: 'three', totalLastFullDay: 8, breakdown24h: { ...route, solana: { volume: 3 } } },
    {
      slug: 'hyperliquid',
      total24h: 4,
      breakdown24h: { arbitrum: { sent: 4 }, hyperliquid: { received: 4 } },
    },
  ]
  const { scope } = await loadNetworkMetrics(marketSource({ metrics: { bridges } }))
  const mainnet = scope(new Set())
  const combined = scope(ethereumL2s)
  assert.deepEqual(
    [...mainnet.transfers],
    [
      ['two', 5],
      ['three', 5],
    ],
  )
  assert.deepEqual(
    [...combined.transfers],
    [
      ['two', 5],
      ['hyperliquid', 4],
    ],
  )
  assert.equal(combined.volume24h, null)
})
