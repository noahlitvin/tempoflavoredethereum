import { catalog, l2Stocks } from '../src/catalog.ts'
import type { SnapshotSource } from './feed.ts'

// Curated IDs for the catalog contracts. Stock wrappers have distinct
// circulating supplies, even when tracking shares of the same company.
const ids: Record<string, string> = {
  USDC: 'usd-coin',
  USDT: 'tether',
  EURC: 'euro-coin',
  WETH: 'weth',
  WBTC: 'wrapped-bitcoin',
  stETH: 'staked-ether',
  DAI: 'dai',
  LINK: 'chainlink',
  UNI: 'uniswap',
  AAVE: 'aave',
  USDe: 'ethena-usde',
  wstETH: 'wrapped-steth',
  rETH: 'rocket-pool-eth',
  LDO: 'lido-dao',
  CRV: 'curve-dao-token',
  ENS: 'ethereum-name-service',
  USDS: 'usds',
  SHIB: 'shiba-inu',
  PEPE: 'pepe',
  BOLD: 'liquity-bold-2',
  ENA: 'ethena',
  GRT: 'the-graph',
  COMP: 'compound-governance-token',
  TSLAx: 'tesla-xstock',
  AAPLon: 'apple-ondo-tokenized-stock',
  TSLAon: 'tesla-ondo-tokenized-stock',
  NVDAon: 'nvidia-ondo-tokenized-stock',
  GOOGLon: 'alphabet-class-a-ondo-tokenized-stock',
  AAPL: 'apple-robinhood-tokenized-stock',
  GOOGLc: 'alphabet-coinbase-tokenized-stock',
}

type Market = { id: string; symbol: string; market_cap: number | null; circulating_supply: number | null }

const byId = new Map([...catalog, ...l2Stocks].map((token) => [ids[token.symbol], token]))
const endpoint =
  'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=' +
  Object.values(ids).join(',') +
  '&per_page=100&sparkline=false'

export function fallbackCaps(source: SnapshotSource) {
  return source(endpoint, (rows: Market[]) => {
    const caps = new Map<string, number>()
    for (const { id, symbol, market_cap, circulating_supply } of rows) {
      const token = byId.get(id)
      if (!token || token.symbol.toLowerCase() !== symbol?.toLowerCase()) continue
      if (
        market_cap &&
        market_cap > 0 &&
        Number.isFinite(market_cap) &&
        circulating_supply &&
        circulating_supply > 0
      ) {
        caps.set(token.address, market_cap)
      }
    }
    return caps
  })
}
