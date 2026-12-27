export type Asset = {
  symbol: string
  network?: 'Base'
  name: string
  amount: number
  price: number
  change: number
  icon: string
}

export type AccountId = 'personal' | 'treasury' | 'meridian'
export type Scope = 'all' | AccountId

export function proposalPath(id: string) {
  return '/terminal/activity?' + new URLSearchParams({ proposed: '1', review: id })
}

export function reviewLabel(count: number) {
  return count === 1 ? 'proposed transaction needs review' : 'proposed transactions need review'
}

export type FeeSource = 'automatic' | 'eth' | 'usdc' | 'sponsor' | 'covered' | 'included'
export type PaidFee = {
  payer: AccountId | 'sponsor' | 'solver'
  provider?: string
  networkPayer?: string
  networkCost?: number
  markup?: number
  symbol: 'USDC' | 'ETH'
  amount: number
  cost: number
}
export type Transfer = {
  network?: Asset['network']
  account?: AccountId
  sponsoredBy?: string
  fee?: PaidFee
  privateApproval?: boolean
  operation?: { title: string; detail: string }
} & (
  | { kind: 'Send'; symbol: string; amount: number; recipient: string; app?: string }
  | { kind: 'Swap'; symbol: string; amount: number; toSymbol: string; toAmount: number; app?: string }
  | { kind: 'Receive'; symbol: string; amount: number; from?: string }
)

export const accountName = 'atlas.eth'
export const accountAddress = '0x7b18a35c5c5be9a92d94432e43db410ad012c97e'
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const quantity = new Intl.NumberFormat('en-US', { maximumFractionDigits: 8 })
export const usd = (n: number) => dollars.format(n)
export const units = (n: number) => quantity.format(n)

export const tokens: Omit<Asset, 'amount'>[] = [
  { symbol: 'ETH', name: 'Ethereum', price: 3216.89, change: 2.37, icon: '/brand/eth.svg' },
  { symbol: 'USDC', name: 'USD Coin', price: 1, change: 0, icon: '/brand/tokens/USDC.png' },
  { symbol: 'USDe', name: 'Ethena USDe', price: 1, change: 0, icon: '/brand/tokens/USDe.png' },
  { symbol: 'wstETH', name: 'Wrapped stETH', price: 3948.85, change: 2.42, icon: '/brand/tokens/wstETH.png' },
  { symbol: 'AAVE', name: 'Aave', price: 214.92, change: -1.16, icon: '/brand/tokens/AAVE.png' },
  { symbol: 'UNI', name: 'Uniswap', price: 8.27, change: 3.42, icon: '/brand/tokens/UNI.png' },
]

export type Entry = Transfer & { time: number; onchain?: boolean; simulatedName?: string; sponsoredFor?: { address: string; name: string; cost: number }; automated?: boolean; from?: string }

export function sampleStablecoins(time: number, includeBase = true): Entry[] {
  const deposits: Entry[] = [
    { kind: 'Receive', symbol: 'USDC', amount: 7090.12, from: 'daniel.eth', time },
    { kind: 'Receive', symbol: 'USDe', amount: 200, from: 'daniel.eth', time },
  ]
  if (includeBase) deposits.push({ kind: 'Receive', symbol: 'USDC', network: 'Base', amount: 5, from: 'daniel.eth', time })
  return deposits
}

export function sampleActivity(now = Date.now()): Entry[] {
  const ago = (minutes: number) => now - minutes * 60_000
  return [
    { kind: 'Receive', symbol: 'ETH', amount: 0.42, from: 'alice.eth', time: ago(8) },
    { kind: 'Send', symbol: 'USDC', amount: 48, recipient: 'alice.eth', time: ago(25),
      fee: { payer: 'personal', symbol: 'USDC', amount: 0.05, cost: 0.05 } },
    { kind: 'Swap', symbol: 'USDC', amount: 800, toSymbol: 'ETH', toAmount: 0.249, time: ago(74),
      fee: { payer: 'personal', symbol: 'ETH', amount: 0.0000373, cost: 0.12 } },
    { kind: 'Send', symbol: 'USDC', amount: 125, recipient: 'bob.eth', time: ago(242) },
    { kind: 'Receive', symbol: 'UNI', amount: 83, from: 'charlie.eth', time: ago(1650) },
    { kind: 'Send', symbol: 'USDC', amount: 79, recipient: 'charlie.eth', time: ago(2700) },
    { kind: 'Swap', symbol: 'ETH', amount: 1, toSymbol: 'wstETH', toAmount: 0.82, time: ago(5 * 1440) },
    { kind: 'Receive', symbol: 'AAVE', amount: 6.1, from: 'lucy.eth', time: ago(7 * 1440) },
    { kind: 'Send', symbol: 'USDC', amount: 28, recipient: 'lucy.eth', time: ago(9 * 1440) },
    { kind: 'Send', symbol: 'USDC', amount: 250, recipient: 'alice.eth', time: ago(13 * 1440) },
    { kind: 'Send', symbol: 'USDC', amount: 125, recipient: 'bob.eth', time: ago(19 * 1440) },
    ...sampleStablecoins(ago(24 * 1440)),
    { kind: 'Receive', symbol: 'ETH', amount: 5.579, from: 'alice.eth', time: ago(365 * 1440) },
  ]
}
