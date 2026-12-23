import { accountAddress, tokens, usd, type AccountId, type Asset, type Entry, type FeeSource, type PaidFee, type Transfer } from './wallet-data.ts'

export const accountInfo = {
  personal: { name: 'Personal', address: accountAddress },
  fees: { name: 'Fee account', address: '0xa1024128aab9288ed921ef0957c71b85bdd08f31' },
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
    { kind: 'Receive', account: 'fees', amount: 18, symbol: 'USDC', network: 'Base', time },
    { kind: 'Receive', account: 'fees', amount: 0.002, symbol: 'ETH', time },
    { kind: 'Receive', account: 'treasury', amount: 8240, symbol: 'USDC', time },
  ]
}

export function holdings(id: AccountId, activity: Entry[]): Asset[] {
  return walletTokens.map(asset => {
    let amount = 0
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

export type FeePolicy = { limit: number; agents: boolean; treasury: boolean; mainnet: boolean; base: boolean; privacy: boolean }
export const defaultPolicy: FeePolicy = { limit: 2, agents: false, treasury: false, mainnet: true, base: true, privacy: true }
export const feeNames = {
  automatic: 'Automatic', reserve: 'Fee account', eth: 'Own ETH', usdc: 'Own USDC', sponsor: 'App sponsor',
}
export type FeeOption = PaidFee & { source: Exclude<FeeSource, 'automatic'>; manualOnly?: boolean }
export type Account = { id: AccountId; name: string; address: string; assets: Asset[]; total: number }
export const feeLabel = (fee: PaidFee) => fee.payer === 'sponsor' ? 'Sponsored' :
  usd(fee.cost) + ' via ' + accountInfo[fee.payer].name

// Illustrative fees only. A payer needs funds on the same network as the operation.
export function feeOptions(tx: Transfer, accounts: Account[], policy: FeePolicy, spent: number, automated = false, privateAccount = false) {
  const result: FeeOption[] = []
  const id = owner(tx)
  if (tx.kind === 'Receive' || id === 'meridian') return result
  if (tx.app === 'CoW Swap' || tx.app === 'Venice') {
    result.push({ source: 'sponsor', payer: 'sponsor', symbol: 'ETH', cost: 0, amount: 0 })
  }
  const baseCost = tx.network ? 0.01 : tx.kind === 'Swap' ? 0.12 : 0.04
  function add(source: FeeOption['source'], payer: AccountId, symbol: PaidFee['symbol']) {
    const cost = symbol === 'USDC' ? Math.ceil(baseCost * 110) / 100 : baseCost
    const amount = symbol === 'USDC' ? cost : Number((cost / tokens[0].price).toFixed(8))
    const available = accounts.find(a => a.id === payer)?.assets
      .find(a => a.symbol === symbol && a.network === tx.network)?.amount ?? 0
    const principal = id === payer && tx.symbol === symbol ? tx.amount : 0
    if (available + 1e-10 < principal + amount) return
    if (source === 'reserve' && spent + cost > policy.limit + 1e-10) return
    const manualOnly = source === 'reserve' && privateAccount && policy.privacy
    result.push({ source, payer, symbol, cost, amount, manualOnly })
  }
  if (id !== 'fees' && (tx.network ? policy.base : policy.mainnet) &&
      (!automated || policy.agents) && (id !== 'treasury' || policy.treasury)) {
    add('reserve', 'fees', tx.network ? 'USDC' : 'ETH')
  }
  if (!automated) {
    add('eth', id, 'ETH')
    add('usdc', id, 'USDC')
  }
  return result
}

// If the shared payer is the only option, stop and let the user decide.
export function chooseFee(options: FeeOption[], source: FeeSource) {
  return options.find(option => source === 'automatic' ? !option.manualOnly : option.source === source)
}
