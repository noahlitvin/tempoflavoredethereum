import { accountAddress, accountName, sampleActivity, tokens, usd, type AccountId, type Asset, type Entry, type FeeSource, type PaidFee, type Transfer } from './wallet-data.ts'
import { initialImplementations, type Implementation } from './implementations.ts'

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
export const sponsorName = accountName + ' sponsor contract'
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
  included: 'Included in quote',
}
export type FeeOption = PaidFee & {
  source: Exclude<FeeSource, 'automatic'>
  provider: string
  networkPayer: string
  route: string
  maxAmount: number // In the charged asset. Demo quotes settle at this exact amount.
  ethPrice: number
  networkCost: number // USD before the provider's percentage markup
  markup: number
  validFor?: number // seconds
  refund: string
}
export type Account = { id: AccountId; name: string; address: string; assets: Asset[]; total: number }
export const feeLabel = (fee: PaidFee) => fee.payer === 'sponsor' ? 'Sponsored' :
  fee.payer === 'solver' ? feeNames.included : usd(fee.cost) + ' in ' + fee.symbol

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
type SponsoredFee = { address: string; time: number; cost: number }
export function sponsorshipSpent(fees: SponsoredFee[], address: string, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  const cents = fees.reduce((sum, fee) =>
    fee.address === address && fee.time >= start ? sum + Math.round(fee.cost * 100) : sum, 0)
  return cents / 100
}

export function sponsorshipUsage(grants: Sponsorship[], entries: Entry[], now = new Date()) {
  const sponsoredFees = entries.flatMap(tx => {
    const recipient = owner(tx)
    const usage = tx.sponsoredFor ?? (recipient !== 'personal' && tx.fee?.payer === 'personal'
      ? { ...accountInfo[recipient], cost: tx.fee.cost } : undefined)
    return usage ? [{ ...usage, time: tx.time, eth: tx.sponsoredFor ? tx.amount : tx.fee!.amount }] : []
  })
  const sponsorships = grants.map(grant => ({ ...grant, spent: sponsorshipSpent(sponsoredFees, grant.address, now) }))
  return { sponsorships, sponsoredFees }
}

const bundlerRoute = 'Bundler · EntryPoint v0.7'
const framesRoute = 'Private submission · EIP-8141 draft'
const noCharge = 'No charge to your account.'

export function coveredFee(grant: Sponsorship & { spent: number }, accounts: Account[], cost: number): FeeOption | undefined {
  if (!grant.active || grant.spent + cost > grant.limit + 1e-10) return
  const eth = accounts.find(a => a.id === 'personal')?.assets.find(a => a.symbol === 'ETH' && !a.network)
  if (!eth || !(eth.price > 0)) return
  const amount = feeInEth(cost, eth.price)
  // The quoted fee is the upper bound in this fixed-price example.
  if (grant.maxFeeEth !== undefined && amount > grant.maxFeeEth) return
  // The personal ledger records funding the sponsor contract, which pays from its deposit.
  if (eth.amount >= amount) return {
    source: 'covered', payer: 'personal', symbol: 'ETH', amount, cost,
    provider: sponsorName, networkPayer: sponsorName, route: bundlerRoute,
    maxAmount: amount, ethPrice: eth.price, networkCost: cost, markup: 0, refund: noCharge,
  }
}

export function overDailyLimit(spent: number, amount: number, fee: number, limit: number) {
  return spent + amount + fee > limit + 1e-10
}

export const baseTokenFee = 0.02

// Demo deployments with a configured submission path. Only the Treasury
// contract has Safe4337Module configured. The delegated Safe does not.
function submissionRoute(implementation: Implementation, network?: Asset['network']) {
  const { name, authority } = implementation
  if (name === 'Default') return network ? undefined : framesRoute
  if (name === 'Safe') return authority === 'contract' && !network ? bundlerRoute : undefined
  if (name === 'Kernel' || name === 'Ambire' || (name === 'MetaMask DeleGator' && authority === 'original')) {
    return bundlerRoute
  }
}

export function feeProvider(implementation: Implementation, network?: Asset['network']) {
  const route = submissionRoute(implementation, network)
  if (route === framesRoute) return 'Frames sponsor'
  // The demo bundler uses v0.7. Circle on Ethereum requires v0.8.
  if (route === bundlerRoute) return network === 'Base' ? 'Circle' : 'Pimlico'
}

// Automatic takes the first eligible option. An explicit choice never silently switches.
export function feeOptions(tx: Transfer, accounts: Account[], preferences = defaultFees,
  grants: (Sponsorship & { spent: number })[] = [],
  implementation = initialImplementations[owner(tx) === 'personal' && tx.network === 'Base' ? 'base' : owner(tx)]) {
  const result: FeeOption[] = []
  const payer = owner(tx)
  const account = accounts.find(a => a.id === payer)
  if (!account || tx.kind === 'Receive' || payer === 'meridian' || (payer === 'treasury' && tx.network)) return result
  const asset = (symbol: string) => account.assets.find(a => a.symbol === symbol && a.network === tx.network)
  const ethPrice = asset('ETH')?.price ?? tokens[0].price
  const free = { symbol: 'ETH', cost: 0, amount: 0, maxAmount: 0, markup: 0, ethPrice, refund: noCharge } as const

  // This demo's USDC sell order assumes an existing allowance. Selling native
  // ETH or submitting an approval is an onchain action with its own fee.
  if (tx.kind === 'Swap' && tx.app === 'CoW Swap' && tx.symbol === 'USDC' && !tx.network) {
    result.push({ ...free, source: 'included', payer: 'solver', provider: 'CoW Swap',
      networkPayer: 'Solver', route: 'Offchain order · Solver settlement', networkCost: 0 })
    return result
  }

  const baseCost = tx.network ? 0.01 : tx.kind === 'Swap' ? 0.12 : 0.04
  const route = submissionRoute(implementation, tx.network)
  if (preferences.allowSponsor && tx.sponsoredBy && route) {
    result.push({ ...free, source: 'sponsor', payer: 'sponsor', provider: tx.sponsoredBy,
      networkPayer: tx.sponsoredBy, route, networkCost: baseCost })
  }
  if (payer === 'treasury' && implementation.name === 'Safe' && route) {
    const grant = grants.find(g => g.address === account.address)
    const covered = grant && coveredFee(grant, accounts, baseCost)
    if (covered) result.push(covered)
  }
  const selfPaid: FeeOption[] = []
  const funded = (symbol: string, amount: number) =>
    (asset(symbol)?.amount ?? 0) + 1e-10 >= amount + (tx.symbol === symbol ? tx.amount : 0)
  const ethAmount = feeInEth(baseCost, ethPrice)
  if (ethPrice > 0 && funded('ETH', ethAmount)) {
    const safe = implementation.name === 'Safe'
    selfPaid.push({
      source: 'eth', payer, symbol: 'ETH', amount: ethAmount, cost: baseCost,
      provider: safe ? 'Safe executor' : 'Direct', networkPayer: safe ? 'Safe executor' : account.name,
      route: safe ? 'Safe execution · ETH reimbursement' : 'Self-paid transaction',
      maxAmount: ethAmount, ethPrice, networkCost: baseCost, markup: 0,
      refund: 'Unused ETH stays with the payer.',
    })
  }
  const provider = feeProvider(implementation, tx.network)
  if (route && provider) {
    // Illustrative fixed USDC quotes include the extra reimbursement call.
    const cost = tx.network ? baseTokenFee : tx.kind === 'Swap' ? 0.15 : 0.05
    const markup = route === framesRoute ? 0 : 10
    if (funded('USDC', cost)) selfPaid.push({
      source: 'usdc', payer, symbol: 'USDC', amount: cost, cost, provider,
      networkPayer: route === framesRoute ? provider : provider + ' paymaster', route,
      maxAmount: cost, ethPrice, networkCost: cost / (1 + markup / 100), markup, validFor: 300,
      refund: 'Fixed quote. No USDC refund if the app call fails.',
    })
  }
  if (preferences.token === 'usdc') selfPaid.reverse()
  return result.concat(selfPaid)
}

export function chooseFee(options: FeeOption[], source: FeeSource) {
  // Signing an offchain order has no separate fee to select, even in manual mode.
  return source === 'automatic' || options[0]?.source === 'included' ? options[0] : options.find(option => option.source === source)
}
