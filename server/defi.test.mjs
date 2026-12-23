import assert from 'node:assert/strict'
import test from 'node:test'
import { loadDefi } from './defi.ts'
import { marketSource, rated } from './market-fixtures.mjs'
import { catalog } from '../src/catalog.ts'

test('protocols and pools link to the project site, its social profile or neither', async () => {
  const protocols = [
    { slug: 'lido-liquid-staking', url: 'https://lido.fi', twitter: 'LidoFinance' },
    { slug: 'market', url: 'https://market.example/supply?chainId=1&utm_source=ref#eth' },
    { slug: 'invite', url: 'http://project.example/r/source' },
    { slug: 'social', url: ' ', twitter: '@Project_1' },
    { slug: 'credentials', url: 'https://alice:pw@invalid.example', twitter: 'Project_2' },
    { slug: 'non-web', url: 'javascript:alert(1)', twitter: 'bad/handle' },
    { slug: 'relative', url: '//project.example/' },
    { slug: 'missing' },
  ].map((p) => ({ ...p, chainTvls: { Ethereum: 1 } }))
  const pools = ['lido', 'social', 'absent'].map((project) => ({
    project, symbol: 'STETH', chain: 'Ethereum', tvlUsd: 10,
  }))
  const { markets } = await loadDefi(marketSource({ protocols, pools }))
  const data = markets('all').combined
  assert.deepEqual(data.protocols.map((p) => p.url), [
    'https://lido.fi/',
    'https://market.example/supply?chainId=1#eth',
    'http://project.example/',
    'https://x.com/Project_1',
    'https://x.com/Project_2',
    null,
    null,
    null,
  ])
  assert.deepEqual(data.pools.map((p) => p.url), ['https://lido.fi/', 'https://x.com/Project_1', null])
})

test('lending and token stats share a single pool feed and use the Aave Core base rate', async (t) => {
  const usdc = { chain: 'Ethereum', project: 'aave-v3', symbol: 'USDC' }
  const pools = [
    { ...usdc, pool: 'effcb4a4-4dcb-45e5-935d-f15542c13e6b', poolMeta: 'Prime Instance', apyBase: 5 },
    { ...usdc, pool: 'aa70268e-4b52-42bf-a116-608b370f9501', apyBase: 3.2, apyReward: 1, apy: 4.2 },
    { chain: 'Ethereum', pool: '71b34441-5a46-431b-a9b3-8c081cd0d74c', apyBase: 3.6, apy: 4.3 },
  ]
  const source = t.mock.fn(marketSource({ pools }))
  const { rates } = await loadDefi(source)
  assert.deepEqual(rates, { apy: 3.2, morphoApy: 3.6 })
  assert.equal(source.mock.calls.filter((c) => c.arguments[0].endsWith('/pools')).length, 1)
})

test('lend preserves zero and never substitutes reward-inclusive APY for a missing base rate', async () => {
  const pool = 'aa70268e-4b52-42bf-a116-608b370f9501'
  for (const apyBase of [0, null]) {
    const pools = [{ pool, chain: 'Ethereum', apyBase, apy: 12 }]
    const { rates } = await loadDefi(marketSource({ pools }))
    assert.deepEqual(rates, { apy: apyBase, morphoApy: null })
  }
})

test('pool volume respects chain identity, counting an address once per pool', async () => {
  const address = catalog[0].address
  const protocols = [{ address, mcap: 123, chainTvls: { Ethereum: 42 } }]
  const pools = [
    { chain: 'Ethereum', volumeUsd1d: 17, underlyingTokens: [address, address] },
    { chain: 'Ethereum', volumeUsd1d: 4, underlyingTokens: [address] },
    { chain: 'Base', volumeUsd1d: 28, underlyingTokens: [address] },
  ]
  const { stats, markets, rates } = await loadDefi(marketSource({ protocols, pools }))
  const market = markets('all')
  assert.equal(stats[address].volume, 21)
  assert.equal(stats[address].mcap, 123)
  assert.equal(market.protocols[0].tvl, 42)
  assert.equal(market.volume24h, null)
  assert.equal(market.openInterest, null)
  assert.deepEqual(rates, { apy: null, morphoApy: null })
})

test('network scope combines only mainnet and L2 balances matching the minimum stage', async () => {
  const protocols = [
    { slug: 'base', category: 'Canonical Bridge', chainTvls: { Ethereum: 100 } },
    {
      slug: 'dex',
      category: 'Dexs',
      chainTvls: { Ethereum: 1, Base: 4, Optimism: 6, 'Base-borrowed': 15, Polygon: 50 },
    },
    { slug: 'arb', category: 'Lending', chainTvls: { Arbitrum: 20 } },
    { slug: 'foreign', category: 'Lending', chainTvls: { Solana: 500 } },
  ]
  const pools = ['Base', 'Ethereum', 'Solana'].map((chain) => ({ chain, project: 'dex', tvlUsd: 25 }))
  const projects = [rated('Optimism', 0), rated('OP Mainnet', 0), rated('Arbitrum', 1), rated('Base', 2)]
  const { markets } = await loadDefi(marketSource({ protocols, pools, projects }))
  const data = markets('all')
  assert.deepEqual(
    data.protocols.map((p) => p.slug),
    ['base', 'dex'],
  )
  assert.equal(data.exchanges.protocols[0].tvl, 1)
  const limited = markets('1')
  assert.deepEqual(limited.groups['1'], ['Arbitrum', 'Base'])
  assert.equal(limited.combined.exchanges.protocols[0].tvl, 5)
  const strict = markets('2')
  assert.equal(strict.combined.lending.count, 0)
  assert.equal(strict.combined.protocols[0].category, 'Canonical Bridge')
  assert.equal(strict.combined.exchanges.protocols[0].tvl, 5)
  const unrated = markets('unclassified')
  assert.equal(unrated.combined.exchanges.protocols[0].tvl, 1)
  assert.equal(unrated.combined.exchanges.pools.length, 1)
  assert.equal(data.combined.exchanges.protocols[0].tvl, 11)
  assert.equal(data.combined.exchanges.protocols[0].l2, 10)
  assert.ok(!('bridges' in data.combined))
  assert.equal(data.combined.count, 3)
  assert.deepEqual(
    data.combined.exchanges.pools.map((p) => p.chain),
    ['Base', 'Ethereum'],
  )
  assert.equal(data.exchanges.pools.length, 1)
})

test('an individual L2 excludes mainnet and other chains from balances, activity and pools', async () => {
  const protocols = [
    { slug: 'dex', category: 'Dexs', chainTvls: { Ethereum: 100, Optimism: 30, Base: 60 } },
    { slug: 'perp', category: 'Derivatives', chainTvls: { Ethereum: 90 } },
    { slug: 'loan', category: 'Lending', chainTvls: { Ethereum: 75, Base: 4 } },
    { slug: 'bridge', category: 'Bridge', chainTvls: { Optimism: 20 } },
  ]
  const pools = ['Ethereum', 'Optimism', 'Base'].map((chain) => ({ chain, project: 'dex', tvlUsd: 5 }))
  const chains = [{ name: 'Optimism', tvl: 35 }, { name: 'Ethereum', tvl: 800 }]
  const venue = (slug, amount) => ({
    slug, breakdown24h: { ethereum: { value: 100 }, optimism: { value: amount }, base: { value: 8 } },
  })
  const metrics = {
    dexs: [venue('dex', 9)],
    derivatives: [venue('perp', 5)],
    'open-interest': [venue('perp', 12)],
    bridges: [venue('bridge', 3)],
  }
  const { markets, chainMarkets } = await loadDefi(marketSource({ protocols, chains, pools, metrics }))
  const op = chainMarkets()['OP Mainnet']
  assert.equal(op.tvl, 35)
  assert.equal(op.volume24h, 9)
  assert.equal(op.openInterest, 12)
  assert.deepEqual(op.protocols.map((p) => [p.slug, p.mainnet, p.tvl, p.volume24h]), [
    ['dex', null, 30, 9],
    ['bridge', null, 20, 3],
    ['perp', null, null, 5],
  ])
  assert.deepEqual(op.exchanges.pools.map((p) => p.chain), ['OP Mainnet'])
  assert.equal(op.lending.count, 0)
  assert.equal(markets('all').combined.exchanges.protocols[0].tvl, 190)
})

test('market segments rank after filtering and classify pools using their protocol', async () => {
  const protocols = [
    ...Array.from({ length: 101 }, (_, i) => ({
      slug: 'stake-' + i,
      category: 'Staking',
      chainTvls: { Ethereum: 100 },
    })),
    { slug: 'swap', category: 'Dexs', chainTvls: { Ethereum: 20 } },
    { slug: 'borrow', category: 'Lending', chainTvls: { Ethereum: 10 } },
    { slug: 'other', category: 'Dexs', chainTvls: { Base: 5 } },
    { slug: 'perps', category: 'Derivatives', chainTvls: { Ethereum: 25 } },
    { slug: 'calls', category: 'Options', chainTvls: { Ethereum: 15 } },
    { slug: 'rates', category: 'Interest Rate Derivatives', chainTvls: { Base: 30 } },
    { slug: 'aggregator', category: 'Derivatives Aggregator', chainTvls: { Ethereum: 35 } },
    { slug: 'predict', category: 'Prediction Market', chainTvls: { Ethereum: 17 } },
    { slug: 'art', category: 'NFT Marketplace', chainTvls: { Ethereum: 19 } },
    { slug: 'art-loans', category: 'NFT Lending', chainTvls: { Ethereum: 6 } },
    { slug: 'arbitrum-bridge', category: 'Canonical Bridge', chainTvls: { Ethereum: 112 } },
    { slug: 'layerzero', category: 'Bridge', chainTvls: { Ethereum: 115 } },
    { slug: 'stargate', category: 'Cross Chain Bridge', chainTvls: { Ethereum: 108 } },
  ]
  const metrics = {
    derivatives: [{ slug: 'perps', breakdown24h: { ethereum: { venue: 42 } } }],
    'options?dataType=dailyNotionalVolume': [{ slug: 'calls', breakdown24h: { ethereum: { venue: 28 } } }],
  }
  const pools = [
    { chain: 'Ethereum', project: 'swap', tvlUsd: 12 },
    { chain: 'Ethereum', project: 'borrow', tvlUsd: 4 },
    { chain: 'Base', project: 'swap', tvlUsd: 25 },
    { chain: 'Ethereum', project: 'calls', tvlUsd: 10 },
    { chain: 'Base', project: 'rates', tvlUsd: 20 },
    { chain: 'Ethereum', project: 'aggregator', tvlUsd: 35 },
  ]
  const { markets } = await loadDefi(marketSource({ protocols, pools, metrics }))
  const data = markets('all')
  assert.equal(data.protocols.length, 112)
  assert.equal(data.protocols.length, data.count)
  assert.equal(data.combined.protocols.length, 114)
  assert.equal(data.combined.protocols.length, data.combined.count)
  assert.deepEqual(
    data.protocols.slice(0, 3).map((p) => p.slug),
    ['layerzero', 'arbitrum-bridge', 'stargate'],
  )
  assert.deepEqual(
    data.exchanges.protocols.map((p) => p.slug),
    ['swap'],
  )
  assert.deepEqual(
    data.exchanges.pools.map((p) => p.project),
    ['swap'],
  )
  assert.equal(data.derivatives.count, 2)
  assert.deepEqual(
    data.derivatives.protocols.map((p) => [p.slug, p.volume24h]),
    [
      ['perps', 42],
      ['calls', 28],
    ],
  )
  assert.deepEqual(
    data.combined.derivatives.protocols.map((p) => p.slug),
    ['rates', 'perps', 'calls'],
  )
  assert.deepEqual(
    data.combined.derivatives.pools.map((p) => p.project),
    ['rates', 'calls'],
  )
  assert.deepEqual(
    data.lending.protocols.map((p) => p.slug),
    ['borrow', 'art-loans'],
  )
  assert.deepEqual(
    data.events.protocols.map((p) => p.slug),
    ['predict'],
  )
  assert.deepEqual(
    data.collectibles.protocols.map((p) => p.slug),
    ['art'],
  )
  assert.deepEqual(
    data.lending.pools.map((p) => p.project),
    ['borrow'],
  )
})
