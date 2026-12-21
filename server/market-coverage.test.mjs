import assert from 'node:assert/strict'
import test from 'node:test'
import { loadDefi } from './defi.ts'
import { marketSource, rated } from './market-fixtures.mjs'

async function feedFixtures(metrics) {
  const projects = [rated('Arbitrum', 1), rated('Base', 2)]
  // Preserve duplicate slugs in both feeds so accidental double-counting fails the test.
  const protocols = Object.values(metrics)
    .flat()
    .map(({ slug, name, category, chainTvls = {} }) => ({ slug, name, category, chainTvls }))
  return loadDefi(marketSource({ protocols, projects, metrics }))
}

test('Variational is scoped to Arbitrum even when TVL is missing', async () => {
  const venue = { name: 'Variational', slug: 'variational', category: 'Derivatives' }
  const volume = { ...venue, breakdown24h: { arbitrum: { Variational: 123 } } }
  const oi = { ...venue, breakdown24h: { arbitrum: { Variational: 42 } } }
  const funded = { name: 'Venue', slug: 'venue', category: 'Derivatives', chainTvls: { Ethereum: 1 } }
  const { markets } = await feedFixtures({
    derivatives: [volume, volume, { ...funded, breakdown24h: { ethereum: { venue: 7 } } }],
    'open-interest': [oi, oi],
  })

  const result = markets('1')
  const strict = markets('2')
  for (const scope of [result, strict.combined]) {
    assert.deepEqual(
      scope.protocols.map((p) => p.slug),
      ['venue'],
    )
    assert.equal(scope.derivatives.count, 1)
  }
  for (const scope of [result.combined, result.combined.derivatives]) {
    assert.equal(scope.count, 2)
    const [first, second] = scope.protocols
    assert.deepEqual(
      scope.protocols.map((p) => p.slug),
      ['venue', 'variational'],
    )
    assert.equal(first.tvl, 1)
    assert.equal(first.volume24h, 7)
    assert.equal(second.name, 'Variational')
    assert.equal(second.tvl, null)
    assert.equal(second.mainnet, null)
    assert.equal(second.l2, null)
    assert.equal(second.volume24h, 123)
    assert.equal(second.openInterest, 42)
  }
  assert.equal(result.combined.openInterest, 42)
  assert.equal(result.combined.exchanges.count, 0)
})

test('selected positive volume or open interest is sufficient regardless of TVL', async () => {
  function venue(slug, category, breakdown24h) {
    return { slug, name: slug, category, breakdown24h }
  }
  const { markets } = await feedFixtures({
    dexs: [
      venue('spot', 'Dexs', { ethereum: { trade: 2 }, base: { trade: 5 }, solana: { trade: 9 } }),
      venue('empty', 'Dexs', { ethereum: { trade: 0 } }),
    ],
    derivatives: [
      venue('volume', 'Derivatives', { ethereum: { perps: 4 } }),
      venue('ineligible', 'Derivatives', { solana: { perps: 55 } }),
      venue('zero', 'Derivatives', { ethereum: { perps: 0 }, arbitrum: { perps: 18 } }),
    ],
    'open-interest': [
      venue('interest', 'Derivatives', { base: { perps: 6 } }),
      venue('inactive', 'Derivatives', { ethereum: { perps: 0 } }),
    ],
  })
  const mainnet = markets('2')
  const { combined } = mainnet
  assert.deepEqual(mainnet.protocols.map((p) => p.slug).sort(), ['spot', 'volume'])
  assert.deepEqual(combined.protocols.map((p) => p.slug).sort(), ['interest', 'spot', 'volume'])
  assert.equal(mainnet.exchanges.protocols[0].volume24h, 2)
  assert.equal(combined.exchanges.protocols[0].volume24h, 7)
  const derivatives = combined.derivatives.protocols
  assert.equal(derivatives.length, 2)
  const volume = derivatives.find((p) => p.slug === 'volume')
  const interest = derivatives.find((p) => p.slug === 'interest')
  assert.equal(volume.volume24h, 4)
  assert.equal(volume.openInterest, null)
  assert.equal(interest.volume24h, null)
  assert.equal(interest.openInterest, 6)
  assert.ok(combined.protocols.every((p) => p.tvl === null))
})

test('all protocols and category filters keep every trading venue after row 100', async () => {
  const derivatives = Array.from({ length: 103 }, (_, i) => ({
    slug: 'perps-' + i,
    name: 'Exchange ' + i,
    category: 'Derivatives',
    chainTvls: i === 0 ? { Arbitrum: 0 } : {},
    breakdown24h: { arbitrum: { perps: i + 1 } },
  }))
  const { markets } = await feedFixtures({ derivatives })
  const result = markets('1')
  assert.equal(result.count, 0)
  for (const scope of [result.combined, result.combined.derivatives]) {
    assert.equal(scope.count, derivatives.length)
    assert.equal(scope.protocols.length, derivatives.length)
    assert.equal(new Set(scope.protocols.map((row) => row.slug)).size, derivatives.length)
    assert.equal(scope.protocols[0].tvl, 0)
    assert.equal(scope.protocols.at(-1).tvl, null)
  }
})

test('Meridian Predict uses only Robinhood prediction volume and leaves swap totals unchanged', async () => {
  const predict = {
    slug: 'meridian-predict',
    name: 'Meridian Predict',
    category: 'Prediction Market',
    total24h: 811,
    breakdown24h: { robinhood: { markets: 30, sports: 11 }, solana: { markets: 770 } },
  }
  const { markets } = await feedFixtures({
    dexs: [{ slug: 'swap', name: 'Exchange', category: 'Dexs', breakdown24h: { ethereum: { trade: 17 } } }],
    'dexs?category=prediction-market': [predict],
  })
  const all = markets('all')
  const restricted = markets('1')
  assert.equal(all.events.count, 0)
  assert.equal(restricted.combined.events.count, 0)
  const { combined } = all
  assert.equal(combined.events.count, 1)
  assert.equal(combined.events.protocols[0].slug, predict.slug)
  assert.equal(combined.events.protocols[0].volume24h, 41)
  assert.equal(combined.events.protocols[0].tvl, null)
  assert.equal(combined.exchanges.count, 1)
  assert.equal(combined.volume24h, 17)
})
