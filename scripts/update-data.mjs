import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { loadDefi } from '../server/defi.ts'
import { snapshotSource } from '../server/feed.ts'
import { tokens } from '../server/tokens.ts'
import { catalog, l2Stocks } from '../src/catalog.ts'

const stages = ['all', '0', '1', '2']
const filenames = ['tokens.json', 'token-stats.json', 'lend.json', ...stages.map((s) => 'markets-' + s + '.json'), 'markets-chains.json']
const defaultDir = fileURLToPath(new URL('../public/data', import.meta.url))

function check(ok, message) {
  if (!ok) throw new Error(message)
}

const positive = (n) => Number.isFinite(n) && n > 0
const optionalAmount = (n) => n === null || (Number.isFinite(n) && n >= 0)
const label = (s) => typeof s === 'string' && s.trim().length > 0

function validateMarket(market, stage) {
  check(market.stage === stage, 'Wrong stage for ' + stage)
  check(market.groups['0'].length && market.groups['1'].length, 'Missing L2 ratings')
  const { chainTvls, groups } = market
  check(chainTvls.Ethereum === market.tvl, 'Mainnet TVL mismatch')
  const total = groups[stage].reduce((sum, chain) => sum + (chainTvls[chain] ?? 0), chainTvls.Ethereum)
  check(Math.abs(total - market.combined.tvl) < 0.01, 'Network TVL mismatch in stage ' + stage)
  for (const scope of [market, market.combined]) validateScope(scope, { stage })
}

// Individual networks can lack an entire metric, pool feed or protocol category.
function validateScope(scope, { stage, chain }) {
  const labelName = chain ?? 'stage ' + stage
  check([scope.tvl, scope.volume24h, scope.openInterest].every(chain ? optionalAmount : positive), 'Missing network summary')
  const interest = scope.derivatives.protocols.reduce((sum, row) => sum + (row.openInterest ?? 0), 0)
  check(Math.abs(interest - (scope.openInterest ?? 0)) < 0.01, 'Open interest missing from derivative rows for ' + labelName)
  const swaps = scope.protocols.reduce((sum, row) =>
    sum + (row.volumeLabel === 'DEX trades' ? row.volume24h ?? 0 : 0), 0)
  check(Math.abs(swaps - (scope.volume24h ?? 0)) < 0.01, 'Swap volume missing from protocol rows for ' + labelName)
  if (!chain) check(scope.pools.length > 0, 'Missing pools')
  for (const row of scope.protocols) {
    if (chain) check(row.mainnet === null, 'Mainnet balance in ' + chain)
    check(Math.abs((row.mainnet ?? 0) + (row.l2 ?? 0) - (row.tvl ?? 0)) < 0.01, 'TVL mismatch for ' + row.slug)
    check(
      [row.name, row.slug, row.category].every(label) &&
        typeof row.logo === 'string' && row.logo.startsWith('https://icons.llamao.fi/') &&
        [row.tvl, row.l2, row.mainnet, row.volume24h, row.openInterest].every(optionalAmount),
      'Malformed protocol ' + row.slug,
    )
  }
  for (const group of [scope, scope.exchanges, scope.derivatives, scope.lending, scope.events, scope.collectibles]) {
    check(group.count === group.protocols.length, 'Protocol count mismatch for ' + labelName)
    if (!chain) check(group.count > 0, 'Missing protocol category for ' + labelName)
    for (const pool of group.pools) {
      if (chain) check(pool.chain === chain, 'Unexpected pool network in ' + chain)
      check(
        [pool.chain, pool.pool, pool.project, pool.symbol].every(label) && positive(pool.tvlUsd) &&
          (pool.apy === null || Number.isFinite(pool.apy)) && optionalAmount(pool.volumeUsd1d),
        'Malformed pool ' + pool.pool,
      )
    }
  }
}

// Reconcile positive upstream figures by product, not by brand. A sibling
// with a TVL adapter is a review cue, never a reason to copy its balance.
export function auditVenues(rows, metrics, parents) {
  const bySlug = new Map(rows.map((row) => [row.slug, row]))
  const gaps = []
  for (const [feed, values] of Object.entries(metrics)) {
    if (!(values instanceof Map) || feed === 'transfers') continue
    const field = feed === 'interestBySlug' ? 'openInterest' : 'volume24h'
    for (const [slug, value] of values) {
      if (value > 0 && bySlug.get(slug)?.[field] !== value) gaps.push({ slug, feed, value })
    }
  }
  const families = Map.groupBy(rows, (row) => parents.get(row.slug))
  const split = []
  for (const [parent, products] of families) {
    if (!parent || !products.some((p) => p.tvl > 0)) continue
    const missing = products.filter((p) => p.tvl == null).map((p) => p.slug)
    if (missing.length) split.push({ parent, missing })
  }
  return { gaps, split }
}

export async function collectData() {
  const coverage = {}
  const { source, drain } = snapshotSource(coverage)
  const [quotes, { stats, rates, markets, chainMarkets, parents, scopeMetrics }] =
    await Promise.all([tokens(source), loadDefi(source)]).finally(drain)
  const views = stages.map(markets)
  const all = views[0]
  const audit = auditVenues(all.combined.protocols, scopeMetrics(new Set(all.groups.all)), parents)
  check(positive(quotes.eth), 'Missing ETH price')
  for (const token of [...quotes.rows, ...quotes.stockQuotes]) {
    check(positive(token.price) && Number.isFinite(token.change), 'Missing quote for ' + (token.symbol ?? token.address))
  }
  for (const token of [...catalog, ...l2Stocks]) {
    const cap = quotes.rows.find((t) => t.address === token.address)?.mcap ?? stats[token.address]?.mcap
    check(positive(cap), 'Missing market cap for ' + token.symbol)
  }
  for (const [address, row] of Object.entries(stats)) {
    check(/^0x[0-9a-f]{40}$/.test(address) && optionalAmount(row.volume) && optionalAmount(row.mcap), 'Invalid token statistics')
  }
  check(Object.values(stats).some((s) => positive(s.volume)), 'Missing token volume')
  check(quotes.rows.some((t) => positive(t.mcap)), 'Missing stablecoin supply')
  check(Number.isFinite(rates.apy) && Number.isFinite(rates.morphoApy), 'Missing USDC lending rates')
  for (const [index, view] of views.entries()) {
    validateMarket(view, stages[index])
    coverage['protocols-' + view.stage] = view.combined.count
  }
  const chains = chainMarkets()
  for (const chain of all.groups.all) {
    check(chains[chain].tvl === (all.chainTvls[chain] ?? null), 'TVL mismatch for ' + chain)
    validateScope(chains[chain], { chain })
  }
  coverage['protocols-chains'] = Object.values(chains).reduce((total, scope) => total + scope.count, 0)
  const updatedAt = new Date().toISOString()
  const documents = [quotes, stats, rates, ...views, { chains }]
  const files = {}
  const contents = {}
  for (const [index, name] of filenames.entries()) {
    const data = documents[index]
    const json = JSON.stringify(name === 'token-stats.json' ? data : { updatedAt, ...data }) + '\n'
    files[name] = { bytes: Buffer.byteLength(json), sha256: createHash('sha256').update(json).digest('hex') }
    contents[name] = json
  }
  const manifest = { updatedAt, files, coverage: Object.fromEntries(Object.entries(coverage).sort()) }
  contents['manifest.json'] = JSON.stringify(manifest, null, 2) + '\n'
  return { manifest, contents, audit }
}

// Stage beside the target so the final rename stays on the same filesystem.
// Do no network IO or serialization after moving the existing directory.
export function publishData(dir, { contents, manifest }) {
  const previous = join(dir, 'manifest.json')
  if (existsSync(dir)) {
    check(lstatSync(dir).isDirectory(), 'Snapshot output must be a directory, not a symlink')
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      check(entry.isFile() && Object.hasOwn(contents, entry.name), 'Unrecognized file in snapshot directory: ' + entry.name)
    }
  }
  if (existsSync(previous)) {
    const old = JSON.parse(readFileSync(previous, 'utf8'))
    for (const [key, count] of Object.entries(old.coverage ?? {})) {
      check(manifest.coverage[key] >= count * 0.75, 'Feed coverage dropped by more than 25%: ' + key)
    }
  }
  const parent = dirname(dir)
  mkdirSync(parent, { recursive: true })
  const temp = mkdtempSync(join(parent, '.update-data-'))
  const next = join(temp, 'next')
  const backup = join(temp, 'previous')
  let installed = false
  try {
    mkdirSync(next)
    for (const name of [...filenames, 'manifest.json']) writeFileSync(join(next, name), contents[name])
    if (existsSync(dir)) renameSync(dir, backup)
    try {
      renameSync(next, dir)
      installed = true
    } catch (error) {
      if (existsSync(backup)) renameSync(backup, dir)
      throw error
    }
  } finally {
    if (installed || !existsSync(backup)) rmSync(temp, { recursive: true, force: true })
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ options: { out: { type: 'string' } } })
    const dir = resolve(values.out ?? defaultDir)
    console.log('Fetching prices, lending rates, network stages and protocol metrics…')
    const data = await collectData()
    for (const { parent, missing } of data.audit.split)
      console.log('Review ' + parent + ' for shared TVL. No separate figure for ' + missing.join(', '))
    for (const { slug, feed, value } of data.audit.gaps)
      console.warn('Unmatched ' + feed + ' for ' + slug + ' ($' + value + ')')
    publishData(dir, data)
    console.log('Saved ' + data.manifest.coverage['protocols-all'] + ' protocols and ' +
      (catalog.length + l2Stocks.length) + ' token quotes in ' + dir + ' at ' + data.manifest.updatedAt)
  } catch (error) {
    console.error('Snapshot update failed: ' + error.message)
    process.exitCode = 1
  }
}
