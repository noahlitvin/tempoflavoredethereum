import { accountAddress, accountName, tokens, usd, type AccountId, type Asset, type Entry, type FeeSource, type PaidFee, type Transfer } from './wallet-data.ts'

export const accountInfo = {
  personal: { name: accountName, address: accountAddress },
  treasury: { name: 'Treasury Safe', address: '0xacc005c67f4907b583fbc76ee7b775afea671052' },
  meridian: { name: 'Meridian Predict', address: '0x5c7e4a900bbf2f0d88679114db118af3cf456ad4' },
}
export const accountIds = Object.keys(accountInfo) as AccountId[]
export const networkName = (tx: Transfer) => tx.account === 'meridian' ? 'Robinhood Chain' : tx.network ?? 'Ethereum Mainnet'
export const owner = (tx: Transfer) => tx.account ?? 'personal'

export const walletTokens = [...tokens, ...tokens.filter(token => ['ETH', 'USDC'].includes(token.symbol))
  .map(token => ({ ...token, network: 'Base' as const }))]

export function otherAccounts(time: number): Entry[] {
  return [
    { kind: 'Receive', account: 'treasury', amount: 8240, symbol: 'USDC', time },
  ]
}

export function holdings(id: AccountId, activity: Entry[], initial?: Asset[]): Asset[] {
  return (initial ?? walletTokens).map(asset => {
    let amount = 'amount' in asset ? Number(asset.amount) : 0
    for (const tx of activity) {
      if (tx.network !== asset.network) continue
      if (owner(tx) === id) {
        if (tx.symbol === asset.symbol) amount += tx.kind === 'Receive' ? tx.amount : -tx.amount
        if (tx.kind === 'Swap' && tx.toSymbol === asset.symbol) amount += tx.toAmount
      }
      if (tx.fee?.payer === id && tx.fee.symbol === asset.symbol) amount -= tx.fee.amount
    }
    return { ...asset, amount: Number(amount.toFixed(8)) }
  })
}

export type FeePolicy = { limit: number; agents: boolean }
export const defaultPolicy: FeePolicy = { limit: 2, agents: false }
export const feeNames = {
  automatic: 'Automatic', eth: 'ETH', usdc: 'USDC', sponsor: 'App sponsor',
}
export type FeeOption = PaidFee & { source: Exclude<FeeSource, 'automatic'> }
export type Account = { id: AccountId; name: string; address: string; assets: Asset[]; total: number }
export const feeLabel = (fee: PaidFee) => fee.payer === 'sponsor' ? 'Sponsored' :
  usd(fee.cost) + ' in ' + fee.symbol

// Illustrative fees only. Charge the sender on the same network as the operation.
export function feeOptions(tx: Transfer, accounts: Account[], policy: FeePolicy, spent: number, automated = false) {
  const result: FeeOption[] = []
  const payer = owner(tx)
  if (tx.kind === 'Receive' || payer === 'meridian' || (automated && !policy.agents)) return result
  if (tx.app === 'CoW Swap' || tx.app === 'Venice') {
    result.push({ source: 'sponsor', payer: 'sponsor', symbol: 'ETH', cost: 0, amount: 0 })
  }
  const baseCost = tx.network ? 0.01 : tx.kind === 'Swap' ? 0.12 : 0.04
  const assets = accounts.find(a => a.id === payer)?.assets
  for (const symbol of ['ETH', 'USDC'] as const) {
    const asset = assets?.find(a => a.symbol === symbol && a.network === tx.network)
    if (!asset) continue
    const cost = symbol === 'USDC' ? Math.ceil(baseCost * 110) / 100 : baseCost
    if (automated && spent + cost > policy.limit + 1e-10) continue
    const amount = symbol === 'USDC' ? cost : Number((cost / asset.price).toFixed(8))
    const available = asset.amount
    const principal = tx.symbol === symbol ? tx.amount : 0
    if (available + 1e-10 < principal + amount) continue
    result.push({ source: symbol === 'ETH' ? 'eth' : 'usdc', payer, symbol, cost, amount })
  }
  return result
}

export function chooseFee(options: FeeOption[], source: FeeSource) {
  return source === 'automatic' ? options[0] : options.find(option => option.source === source)
}
