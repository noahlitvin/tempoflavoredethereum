import { ethereumChainName, ethereumL2s } from './ethereum-l2s.ts'
import type { SnapshotSource } from './feed.ts'

type Chain = { name: string; tvl: number }
type Venue = {
  slug: string
  totalLastFullDay?: number
  protocolType?: string
  breakdown24h?: Record<string, Record<string, number> | null> | null
}

// The metrics API uses adapter IDs, while /v2/chains uses display names.
const networkNames = new Map([...ethereumL2s].map((name) => [name.toLowerCase().replaceAll(' ', '_'), name]))
networkNames.set('ethereum', 'Ethereum')
networkNames.set('optimism', 'OP Mainnet')
networkNames.set('wc', 'World Chain')
networkNames.set('era', 'ZKsync Era')
networkNames.set('move', 'Movement')
networkNames.set('fuel', 'Fuel Ignition')
networkNames.set('reya', 'ReyaChain')
networkNames.set('robinhood', 'Robinhood Chain')

function valid(value: number) {
  return Number.isFinite(value) && value >= 0
}

function chainTvl(chains: Chain[]) {
  // Use chain totals, not a sum of protocols, which can include bridge escrow
  // and receipt tokens backed by assets already counted elsewhere.
  const tvls = new Map<string, number>()
  for (const { name, tvl } of chains) {
    const canonical = ethereumChainName(name)
    if (!valid(tvl) || (canonical !== 'Ethereum' && !ethereumL2s.has(canonical))) continue
    // Some chains also have a legacy entry with zero TVL.
    if (name === canonical || !tvls.has(canonical)) tvls.set(canonical, tvl)
  }
  return tvls
}

function venueRows({ protocols }: { protocols: Venue[] }) {
  const seen = new Set<string>()
  const rows = []
  for (const p of protocols) {
    if (p.protocolType && p.protocolType !== 'protocol') continue
    if (!p.slug || seen.has(p.slug)) continue
    seen.add(p.slug)
    // Retain per-chain figures for both individual networks and stage views.
    // For open interest each venue reports its latest snapshot.
    const amounts = new Map<string, number>()
    for (const [id, values] of Object.entries(p.breakdown24h ?? {})) {
      const chain = networkNames.get(id)
      if (!chain) continue
      const amountsForChain = Object.values(values ?? {}).filter(valid)
      if (amountsForChain.length)
        amounts.set(
          chain,
          amountsForChain.reduce((a, b) => a + b),
        )
    }
    if (amounts.size)
      rows.push({
        slug: p.slug,
        amounts,
        chains: Object.keys(p.breakdown24h ?? {}).length,
        // Only the completed daily total covers the same window as breakdown24h.
        total: p.totalLastFullDay,
      })
  }
  return rows
}

function venueMetrics(rows: ReturnType<typeof venueRows>, networks: Set<string>) {
  const bySlug = new Map<string, number>()
  let total: number | null = null
  for (const { slug, amounts } of rows) {
    let amount: number | null = null
    for (const [chain, value] of amounts) {
      if (networks.has(chain)) amount = (amount ?? 0) + value
    }
    if (amount == null) continue
    total = (total ?? 0) + amount
    // The same venue can report both perpetual and options notional volume.
    bySlug.set(slug, (bySlug.get(slug) ?? 0) + amount)
  }
  return { total, bySlug }
}

// Both ends report a bridge transfer. A single matching side is unambiguous.
// If all sides match, use the provider's deduplicated total. With only a
// subset of several sides we cannot determine which routes would overlap.
function bridgeVolumes(rows: ReturnType<typeof venueRows>, networks: Set<string>) {
  const result = new Map<string, number>()
  for (const { slug, amounts, chains, total } of rows) {
    const matches = [...amounts].filter(([chain]) => networks.has(chain))
    if (matches.length === 1) result.set(slug, matches[0][1])
    else if (matches.length === chains && total != null && valid(total)) result.set(slug, total)
  }
  return result
}

export async function loadNetworkMetrics(source: SnapshotSource) {
  const [chains, dexs, perpOI, optionOI, rateOI, transfers, perpRows, optionRows, rateRows, events] = await Promise.all([
    source('https://api.llama.fi/v2/chains', chainTvl),
    source('https://api.llama.fi/v2/metrics/dexs', venueRows),
    source('https://api.llama.fi/v2/metrics/open-interest', venueRows),
    source('https://api.llama.fi/v2/metrics/open-interest?category=options', venueRows),
    source('https://api.llama.fi/v2/metrics/open-interest?category=interest-rate-derivatives', venueRows),
    source('https://api.llama.fi/v2/metrics/bridges', venueRows),
    source('https://api.llama.fi/v2/metrics/derivatives', venueRows),
    // The default options measure is premiums, not the value traded.
    source('https://api.llama.fi/v2/metrics/options?dataType=dailyNotionalVolume', venueRows),
    source('https://api.llama.fi/v2/metrics/derivatives?category=interest-rate-derivatives', venueRows),
    source('https://api.llama.fi/v2/metrics/dexs?category=prediction-market', venueRows),
  ])
  // The default OI feed is perpetuals only. Keep the three product sets
  // disjoint so a change in upstream grouping can't inflate the headline.
  const oi = [...perpOI, ...optionOI, ...rateOI]
  const seen = new Set<string>()
  for (const { slug } of oi) {
    if (seen.has(slug)) throw Error('Overlapping open interest feeds for ' + slug)
    seen.add(slug)
  }
  const derivativeRows = [...perpRows, ...optionRows, ...rateRows]
  function scope(selected: Set<string>, includeMainnet = true) {
    const networks = includeMainnet ? new Set(['Ethereum', ...selected]) : selected
    const eth = includeMainnet ? chains.get('Ethereum') ?? null : 0
    const l2s = [...chains].filter(([name]) => selected.has(name) && name !== 'Ethereum')
    const available = eth != null && (selected.size === 0 || l2s.length > 0)
    const volume = venueMetrics(dexs, networks)
    const { total, bySlug: interestBySlug } = venueMetrics(oi, networks)
    return {
      tvl: available ? l2s.reduce((a, [, v]) => a + v, eth) : null,
      volume24h: volume.total,
      volumes: volume.bySlug,
      derivativeVolumes: venueMetrics(derivativeRows, networks).bySlug,
      predictionVolumes: venueMetrics(events, networks).bySlug,
      transfers: bridgeVolumes(transfers, networks),
      openInterest: total,
      interestBySlug,
    }
  }
  // Keep every reported network available when previewing a different stage.
  return { scope, chainTvls: Object.fromEntries(chains) }
}
