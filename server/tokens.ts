import type { SnapshotSource } from './feed.ts'
import { catalog, l2Stocks } from '../src/catalog.ts'

const urls = catalog
  .map((t) => 'ethereum:' + t.address)
  .concat(
    l2Stocks.map((t) => t.chain + ':' + t.address),
    'coingecko:ethereum',
  )
  .join(',')

type Coins<T> = { coins: Record<string, T> }
type Stablecoin = {
  symbol: string
  pegType: string
  chainCirculating?: { Ethereum?: unknown }
  circulating?: Record<string, number>
}

export async function tokens(source: SnapshotSource) {
  const [prices, changes, stable] = await Promise.all([
    source('https://coins.llama.fi/prices/current/' + urls, (r: Coins<{ price: number }>) => r.coins),
    source('https://coins.llama.fi/percentage/' + urls + '?period=24h', (r: Coins<number>) => r.coins),
    source(
      'https://stablecoins.llama.fi/stablecoins?includePrices=true',
      (r: { peggedAssets: Stablecoin[] }) => r.peggedAssets,
    ),
  ])
  const rows = catalog.map((token) => {
    const key = 'ethereum:' + token.address
    const peg = token.symbol === 'EURC' ? 'peggedEUR' : 'peggedUSD'
    const asset = stable.find(
      (s) => s.symbol === token.symbol && s.pegType === peg && s.chainCirculating?.Ethereum,
    )
    const price = prices[key]?.price ?? null
    const supply = asset?.circulating?.[peg]
    return { ...token, price, change: changes[key] ?? null, mcap: supply && price ? supply * price : null }
  })
  const stockQuotes = l2Stocks.map(({ chain, address }) => {
    const key = chain + ':' + address
    return { address, price: prices[key]?.price ?? null, change: changes[key] ?? null }
  })
  return { rows, stockQuotes, eth: prices['coingecko:ethereum']?.price ?? null }
}
