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
  id: string
  symbol: string
  pegType: string
  chainCirculating?: { Ethereum?: unknown }
  circulating?: Record<string, number>
}

export async function tokens(source: SnapshotSource) {
  // Bind both endpoints to one cutoff so differently cached "current" feeds
  // can't pair a fresh price with yesterday's percentage window.
  const at = Math.floor(Date.now() / 1000)
  const [prices, changes, stable] = await Promise.all([
    source(`https://coins.llama.fi/prices/historical/${at}/${urls}`, (r: Coins<{ price: number }>) => r.coins),
    source(`https://coins.llama.fi/percentage/${urls}?period=24h&timestamp=${at}`, (r: Coins<number>) => r.coins),
    source(
      'https://stablecoins.llama.fi/stablecoins?includePrices=true',
      (r: { peggedAssets: Stablecoin[] }) => r.peggedAssets,
    ),
  ])
  const rows = catalog.map((token) => {
    const key = 'ethereum:' + token.address
    const peg = token.symbol === 'EURC' ? 'peggedEUR' : 'peggedUSD'
    // Sky and Liquity share tickers with unrelated stablecoins on mainnet.
    const id = token.symbol === 'USDS' ? '209' : token.symbol === 'BOLD' ? '269' : undefined
    const asset = stable.find(
      (s) => s.symbol === token.symbol && s.pegType === peg && s.chainCirculating?.Ethereum &&
        (!id || String(s.id) === id),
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
