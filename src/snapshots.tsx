import type { NetworkGroups, Stage } from './ChainSelector'
import { useData } from './shared'

export type Quote = { address: string; price: number | null; change: number | null }
type TokenQuote = Quote & {
  symbol: string
  name: string
  mcap: number | null
  explorer?: string
  chain?: string
}
type Stats = Record<string, { mcap: number | null; volume: number | null }>
export type Rates = { apy: number | null; morphoApy: number | null }

type Market = Scope & {
  updatedAt: string
  combined: Scope
  groups: NetworkGroups
  chainTvls: Record<string, number>
}
export type Scope = MarketRows & {
  exchanges: MarketRows
  lending: MarketRows
  derivatives: MarketRows
  events: MarketRows
  collectibles: MarketRows
  openInterest: number | null
  tvl: number | null
  volume24h: number | null
}
export type MarketRows = {
  count: number
  protocols: {
    name: string
    category: string
    tvl: number | null
    openInterest: number | null
    volume24h: number | null
    volumeLabel: string
    mainnet: number | null
    l2: number | null
    slug: string
    logo: string
    url: string | null
  }[]
  pools: {
    chain: string
    symbol: string
    project: string
    url: string | null
    tvlUsd: number
    apy: number | null
    volumeUsd1d: number | null
    pool: string
  }[]
}

type Snapshots = {
  tokens: { updatedAt: string; eth: number | null; rows: TokenQuote[]; stockQuotes: Quote[] }
  'markets-chains': { updatedAt: string; chains: Record<string, Scope> }
  'token-stats': Stats
  lend: Rates & { updatedAt: string }
} & Record<`markets-${Stage}`, Market>

export async function snapshot<K extends keyof Snapshots>(name: K): Promise<Snapshots[K]> {
  const response = await fetch('/data/' + name + '.json')
  if (!response.ok) throw Error('Snapshot unavailable.')
  return response.json()
}

export function useSnapshot<K extends keyof Snapshots>(name: K, enabled = true) {
  // Recheck long-running tabs hourly. Navigation reuses the browser's HTTP cache.
  return useData(enabled ? name : '', () => snapshot(name), 60 * 60_000)
}

export function SnapshotDate({ value }: { value?: string }) {
  if (!value) return null
  const date = new Date(value)
  return (
    <time className="snapshot-date" dateTime={value} tabIndex={0} data-tooltip={date.toUTCString()}>
      As of {date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
    </time>
  )
}
