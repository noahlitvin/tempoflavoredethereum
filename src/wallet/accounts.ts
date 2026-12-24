import { accountAddress, accountName, sampleActivity, tokens, usd, type AccountId, type Asset, type Entry, type FeeSource, type PaidFee, type Transfer } from './wallet-data.ts'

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

export type FeePreferences = { automatic: boolean; token: 'eth' | 'usdc'; allowSponsor: boolean }
export const defaultFees: FeePreferences = { automatic: true, token: 'usdc', allowSponsor: true }
export type Sponsorship = { address: string; name: string; active: boolean; limit: number; maxFeeEth?: number }
export const initialGrants: Sponsorship[] = [{ ...accountInfo.treasury, active: true, limit: 10, maxFeeEth: 0.0001 }]
const demoFee = 0.04
const feeInEth = (cost: number, price: number) => Number((cost / price).toFixed(8))

function sponsorshipPayment({ address, name }: Sponsorship, amount: number, time: number): Entry {
  return {
    kind: 'Send', account: 'personal', symbol: 'ETH', amount, time,
    recipient: 'Network fees for ' + name, sponsoredFor: { address, name, cost: demoFee },
  }
}

export function initialActivity(now = new Date()): Entry[] {
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  const eth = tokens.find(token => token.symbol === 'ETH')!
  const fee = sponsorshipPayment(initialGrants[0], feeInEth(demoFee, eth.price), Math.max(monthStart, now.getTime() - 60 * 60_000))
  return [...sampleActivity(now.getTime()), fee].sort((a, b) => b.time - a.time)
}

export const feeNames = {
  automatic: 'Automatic', eth: 'ETH', usdc: 'USDC', sponsor: 'App sponsor', covered: accountName,
}
export type FeeOption = PaidFee & { source: Exclude<FeeSource, 'automatic'> }
export type Account = { id: AccountId; name: string; address: string; assets: Asset[]; total: number }
export const feeLabel = (fee: PaidFee) => fee.payer === 'sponsor' ? 'Sponsored' :
  usd(fee.cost) + ' in ' + fee.symbol

// Keep fees paid for other accounts out of the sender’s own fee total.
export function personalFeeHistory(entries: Entry[], now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  const payments = entries.flatMap(tx =>
    owner(tx) === 'personal' && tx.fee?.payer === 'personal' && tx.time >= start
      ? [{ time: tx.time, network: networkName(tx), ...tx.fee }] : [])
  const cents = payments.reduce((amount, fee) => amount + Math.round(fee.cost * 100), 0)
  return { payments, spent: cents / 100 }
}

// Keep usage in the ledger so pausing or recreating a grant cannot reset its budget.
export function sponsorshipUsage(grants: Sponsorship[], entries: Entry[], now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  const sponsoredFees = entries.flatMap(tx => {
    const recipient = owner(tx)
    const usage = tx.sponsoredFor ?? (recipient !== 'personal' && tx.fee?.payer === 'personal'
      ? { ...accountInfo[recipient], cost: tx.fee.cost } : undefined)
    return usage ? [{ ...usage, time: tx.time, eth: tx.sponsoredFor ? tx.amount : tx.fee!.amount }] : []
  })
  const sponsorships = grants.map(grant => {
    const cents = sponsoredFees.reduce((sum, fee) =>
      fee.address === grant.address && fee.time >= start ? sum + Math.round(fee.cost * 100) : sum, 0)
    return { ...grant, spent: cents / 100 }
  })
  return { sponsorships, sponsoredFees }
}

export function coveredFee(grant: Sponsorship & { spent: number }, accounts: Account[], cost: number): FeeOption | undefined {
  if (!grant.active || grant.spent + cost > grant.limit + 1e-10) return
  const eth = accounts.find(a => a.id === 'personal')?.assets.find(a => a.symbol === 'ETH' && !a.network)
  if (!eth) return
  const amount = feeInEth(cost, eth.price)
  // The quoted fee is the upper bound in this fixed-price example.
  if (grant.maxFeeEth !== undefined && amount > grant.maxFeeEth) return
  if (eth.amount >= amount) return { source: 'covered', payer: 'personal', symbol: 'ETH', amount, cost }
}

export function overDailyLimit(spent: number, amount: number, fee: number, limit: number) {
  return spent + amount + fee > limit + 1e-10
}

export const baseTokenFee = 0.02

// Automatic takes the first eligible option. An explicit choice never silently switches.
export function feeOptions(tx: Transfer, accounts: Account[], preferences = defaultFees,
  grants: (Sponsorship & { spent: number })[] = []) {
  const result: FeeOption[] = []
  const payer = owner(tx)
  if (tx.kind === 'Receive' || payer === 'meridian') return result
  if (preferences.allowSponsor && (tx.app === 'CoW Swap' || tx.app === 'Venice')) {
    result.push({ source: 'sponsor', payer: 'sponsor', symbol: 'ETH', cost: 0, amount: 0 })
  }
  const baseCost = tx.network ? 0.01 : tx.kind === 'Swap' ? 0.12 : 0.04
  if (payer === 'treasury' && !tx.network) {
    const grant = grants.find(g => g.address === accountInfo.treasury.address)
    const covered = grant && coveredFee(grant, accounts, baseCost)
    if (covered) result.push(covered)
  }
  const assets = accounts.find(a => a.id === payer)?.assets
  const order = preferences.token === 'usdc' ? ['USDC', 'ETH'] as const : ['ETH', 'USDC'] as const
  for (const symbol of order) {
    const asset = assets?.find(a => a.symbol === symbol && a.network === tx.network)
    if (!asset) continue
    const cost = symbol === 'USDC' ? (tx.network ? baseTokenFee : Math.ceil(baseCost * 110) / 100) : baseCost
    const amount = symbol === 'USDC' ? cost : Number((cost / asset.price).toFixed(8))
    const principal = tx.symbol === symbol ? tx.amount : 0
    if (asset.amount + 1e-10 < principal + amount) continue
    result.push({ source: symbol === 'ETH' ? 'eth' : 'usdc', payer, symbol, cost, amount })
  }
  return result
}

export function chooseFee(options: FeeOption[], source: FeeSource) {
  return source === 'automatic' ? options[0] : options.find(option => option.source === source)
}
