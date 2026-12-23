import { ethereumL2s, ethereumChainName } from './ethereum-l2s.ts'
import { getStages } from './l2-stages.ts'
import { l2Underlying } from './l2-tokens.ts'
import type { SnapshotSource } from './feed.ts'
import { fallbackCaps } from './market-caps.ts'
import { loadNetworkMetrics } from './network-metrics.ts'

type Protocol = {
  parentProtocol?: string
  name: string
  slug: string
  category: string
  logo: string
  url?: string | null
  twitter?: string | null
  chainTvls?: Record<string, number>
  address?: string
  mcap?: number
}

function ethAddress(raw?: string) {
  const address = raw?.toLowerCase().replace(/^ethereum:/, '')
  return address && /^0x[0-9a-f]{40}$/.test(address) ? address : null
}

function projectUrl(website: Protocol['url'], twitter: Protocol['twitter']) {
  const raw = typeof website === 'string' ? website.trim() : ''
  const url = /^https?:\/\//i.test(raw) ? URL.parse(raw) : null
  if (
    url && !url.username && !url.password &&
    /\.[a-z]{2,}$/i.test(url.hostname) && !/(^|\.)defillama\.com$/i.test(url.hostname)
  ) {
    // Keep project-specific routes and network selectors, but drop referral codes.
    if (/\/(join|referral|ref|r|invite|share)(\/|$)/i.test(url.pathname) || /^#\/ref\//i.test(url.hash))
      return url.origin + '/'
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_.*|ref|referrer|join|invite|anchorRef|channelId|code|tid|f)$/i.test(key)) url.searchParams.delete(key)
    }
    return url.href
  }
  const handle = typeof twitter === 'string' && twitter.trim().match(/^@?([a-z0-9_]{1,15})$/i)
  return handle ? 'https://x.com/' + handle[1] : null
}

function protocolRows(rows: Protocol[]) {
  const caps = new Map<string, number>()
  const parents = new Map<string, string>()
  for (const row of rows) {
    if (row.parentProtocol) parents.set(row.slug, row.parentProtocol)
    const address = ethAddress(row.address)
    if (address && typeof row.mcap === 'number' && row.mcap >= 0) caps.set(address, row.mcap)
  }
  const catalog = rows
    .filter((row) => row.category !== 'CEX')
    .map(({ name, slug, category, logo, url, twitter, chainTvls }) => {
      // Exact matches exclude borrowed, staking and other supplemental buckets.
      const eth = chainTvls?.Ethereum
      const mainnet = typeof eth === 'number' && Number.isFinite(eth) && eth >= 0 ? eth : null
      const balances = new Map<string, number>()
      for (const [chain, value] of Object.entries(chainTvls ?? {})) {
        const network = ethereumChainName(chain)
        if (ethereumL2s.has(network) && Number.isFinite(value) && value >= 0) {
          if (network === chain || !balances.has(network)) balances.set(network, value)
        }
      }
      return { name, slug, category, logo, url: projectUrl(url, twitter), mainnet, balances }
    })
  // Keep protocols with no TVL until volume and interest can be scoped to the selected networks.
  return { bySlug: new Map(catalog.map((p) => [p.slug, p])), caps, parents }
}

type Pool = {
  chain: string
  pool: string
  project: string
  symbol: string
  tvlUsd: number
  apy: number | null
  apyBase: number | null
  volumeUsd1d: number | null
  underlyingTokens?: string[]
}
// Multiple Aave V3 markets use the same tokens on Ethereum. Pin Core and exclude rewards.
const aaveCoreUsdc = 'aa70268e-4b52-42bf-a116-608b370f9501'
const gauntletUsdcPrime = '71b34441-5a46-431b-a9b3-8c081cd0d74c'

function rate(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function poolRows({ data }: { data: Pool[] }) {
  const volumes = new Map<string, number>()
  for (const { chain: raw, underlyingTokens, volumeUsd1d } of data) {
    if (typeof volumeUsd1d !== 'number' || !underlyingTokens?.length) continue
    const chain = ethereumChainName(raw)
    if (chain !== 'Ethereum' && !ethereumL2s.has(chain)) continue
    // Attribute the whole pool once per asset, even if both a native
    // and a bridged contract in this pool map to the same mainnet token.
    const assets = underlyingTokens.map((token) =>
      chain === 'Ethereum' ? ethAddress(token) : token && l2Underlying(chain, token),
    )
    for (const address of new Set(assets)) {
      if (address) volumes.set(address, (volumes.get(address) ?? 0) + volumeUsd1d)
    }
  }
  const ranked = data
    .map((row) => ({ ...row, chain: row.chain === 'Move' ? 'Movement' : ethereumChainName(row.chain) }))
    .filter((row) => row.tvlUsd > 0 && (row.chain === 'Ethereum' || ethereumL2s.has(row.chain)))
    .sort((a, b) => b.tvlUsd - a.tvlUsd)
    .map(({ chain, pool, project, symbol, tvlUsd, apy, volumeUsd1d }) => ({
      chain,
      pool,
      project,
      symbol,
      tvlUsd,
      apy,
      volumeUsd1d,
    }))
  const supplyApy = rate(data.find((row) => row.pool === aaveCoreUsdc)?.apyBase)
  const morphoApy = rate(data.find((row) => row.pool === gauntletUsdcPrime)?.apyBase)
  return { ranked, volumes, rates: { apy: supplyApy, morphoApy } }
}

function tokenStats(caps: Map<string, number>, volumes: Map<string, number>, fallback: Map<string, number>) {
  const stats: Record<string, { mcap: number | null; volume: number | null }> = {}
  for (const [address, mcap] of caps) stats[address] = { mcap, volume: null }
  for (const [address, volume] of volumes) {
    stats[address] = { mcap: stats[address]?.mcap ?? null, volume }
  }
  for (const [address, cap] of fallback) {
    const row = (stats[address] ??= { mcap: null, volume: null })
    if (row.mcap == null || row.mcap <= 0) row.mcap = cap
  }
  return stats
}

// Project each provider response once, then derive every stage from the same data.
export async function loadDefi(source: SnapshotSource) {
  const [stages, { bySlug, caps, parents }, pools, fallback, networkMetrics] = await Promise.all([
    getStages(source),
    source('https://api.llama.fi/protocols', protocolRows),
    source('https://yields.llama.fi/pools', poolRows),
    fallbackCaps(source),
    loadNetworkMetrics(source),
  ])
  const rated = [...ethereumL2s].filter((chain) => stages.has(chain))
  const groups = {
    all: [...ethereumL2s],
    '0': rated,
    '1': rated.filter((chain) => Number(stages.get(chain)) >= 1),
    '2': rated.filter((chain) => stages.get(chain) === '2'),
    unclassified: [...ethereumL2s].filter((chain) => !stages.has(chain)),
  }
  const bridge = /(^| )Bridge$/i
  const derivative = /^(Derivatives|Options|Interest Rate Derivatives)$/i
  function rankings(networks: Set<string>, includeMainnet = true) {
    const { volumes, transfers, derivativeVolumes, predictionVolumes, interestBySlug, ...summary } =
      networkMetrics.scope(networks, includeMainnet)
    const eligible = []
    for (const { balances, ...p } of bySlug.values()) {
      if (!includeMainnet) p.mainnet = null
      let l2: number | null = null
      for (const [chain, value] of balances) if (networks.has(chain)) l2 = (l2 ?? 0) + value
      const tvl = p.mainnet == null && l2 == null ? null : (p.mainnet ?? 0) + (l2 ?? 0)
      const [volume, volumeLabel] = bridge.test(p.category)
        ? [transfers, 'Bridge transfers']
        : derivative.test(p.category)
          ? [derivativeVolumes, 'Notional trading volume for ' + p.category.toLowerCase()]
          : p.category === 'Prediction Market'
            ? [predictionVolumes, 'Prediction market trading volume']
            : [volumes, 'DEX trades']
      const volume24h = volume.get(p.slug) ?? null
      const openInterest = interestBySlug.get(p.slug) ?? null
      const traded = volume !== transfers && (volume24h ?? 0) > 0
      if ((tvl ?? 0) > 0 || traded || (openInterest ?? 0) > 0)
        eligible.push({ ...p, l2, tvl, volume24h, volumeLabel, openInterest })
    }
    const ranked = eligible.sort(
      (a, b) => (b.tvl ?? -1) - (a.tvl ?? -1) || (b.volume24h ?? 0) - (a.volume24h ?? 0),
    )
    const yieldPools = pools.ranked.filter((p) => p.chain === 'Ethereum' ? includeMainnet : networks.has(p.chain))
    function segment(matches: (category: string) => boolean) {
      const entries = ranked.filter((p) => matches(p.category))
      return {
        count: entries.length,
        protocols: entries,
        pools: yieldPools
          .filter((p) => matches(bySlug.get(p.project)?.category ?? ''))
          .slice(0, 100)
          .map((p) => {
            // The stETH pool still uses Lido's original project slug.
            const slug = p.project === 'lido' && p.symbol === 'STETH' ? 'lido-liquid-staking' : p.project
            return { ...p, url: bySlug.get(slug)?.url ?? null }
          }),
      }
    }
    return {
      ...summary,
      ...segment(() => true),
      exchanges: segment((c) => /^Dexs$/i.test(c)),
      lending: segment((c) => /(^| )Lending$/i.test(c)),
      derivatives: segment((c) => derivative.test(c)),
      events: segment((c) => c === 'Prediction Market'),
      collectibles: segment((c) => c === 'NFT Marketplace'),
    }
  }

  const mainnet = rankings(new Set())
  function markets(stage: keyof typeof groups) {
    return { ...mainnet, combined: rankings(new Set(groups[stage])), stage, groups, chainTvls: networkMetrics.chainTvls }
  }
  function chainMarkets() {
    return Object.fromEntries(groups.all.map((name) => [name, rankings(new Set([name]), false)]))
  }
  return {
    stats: tokenStats(caps, pools.volumes, fallback),
    rates: pools.rates,
    markets,
    chainMarkets,
    // For local reconciliation only. Parent relationships don't establish shared balances.
    parents,
    scopeMetrics: networkMetrics.scope,
  }
}
