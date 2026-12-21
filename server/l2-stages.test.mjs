import test from 'node:test'
import assert from 'node:assert/strict'
import { getStages } from './l2-stages.ts'
import { loadDefi } from './defi.ts'
import { marketSource, rated } from './market-fixtures.mjs'

test('stage lookup uses active reviewed Ethereum networks', async () => {
  const projects = [
    { ...rated('Arbitrum One', 1), id: 'arbitrum' },
    rated('Starknet', 2),
    { ...rated('Base', 1), isUnderReview: true },
    { ...rated('Ink', 1), isArchived: true },
    { ...rated('OP Mainnet', 1), layer: 'layer3' },
    { ...rated('Blast', 1), stage: 'Under review' },
    rated('Other network', 1),
  ]
  const stages = await getStages(marketSource({ projects }))
  assert.deepEqual([...stages], [
    ['Arbitrum', '1'],
    ['Starknet', '2'],
  ])
})

test('Meridian Predict follows Robinhood Chain eligibility as its stage changes', async () => {
  const protocols = [
    { slug: 'meridian-predict', category: 'Prediction Market', chainTvls: { 'Robinhood Chain': 80 } },
    { slug: 'other', category: 'Prediction Market', chainTvls: { Linea: 40 } },
  ]
  async function eventsFor(robinhood) {
    const projects = [robinhood, rated('Linea', 0)]
    const { markets } = await loadDefi(marketSource({ projects, protocols }))
    return (stage) => markets(stage).combined.events.protocols.map((p) => p.slug)
  }
  const first = await eventsFor({ ...rated('Robinhood Chain', 0), stage: 'Not applicable' })
  assert.deepEqual(first('all'), ['meridian-predict', 'other'])
  assert.deepEqual(first('unclassified'), ['meridian-predict'])
  assert.deepEqual(first('0'), ['other'])
  const next = await eventsFor(rated('Robinhood Chain', 0))
  assert.deepEqual(next('0'), ['meridian-predict', 'other'])
  assert.deepEqual(next('1'), [])
})
