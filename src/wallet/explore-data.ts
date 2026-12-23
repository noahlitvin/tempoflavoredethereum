import { catalog } from '../catalog'
import { api, rpc } from '../shared'
import { snapshot } from '../snapshots'
import { shortAccount } from './AccountMark'
import { tokens, type Asset, type Entry } from './wallet-data'

const registry = '0x00000000000c2e074ec69a0dfb2997ba6c7d2e1e'
const addressPattern = /^0x[0-9a-fA-F]{40}$/

async function readAddress(to: string, data: string) {
  const result = await rpc('eth_call', [{ to, data }, 'latest'])
  if (!/^0x0{24}[a-fA-F0-9]{40}$/.test(result) || /^0x0+$/.test(result)) {
    throw Error('No mainnet address found for this name. Try an Ethereum address.')
  }
  return '0x' + result.slice(-40)
}

export async function resolveAccount(input: string) {
  const value = input.trim()
  const { getAddress } = await import('ethers/address')
  if (addressPattern.test(value)) {
    try {
      const address = getAddress(value)
      return { address, name: shortAccount(address) }
    } catch {
      throw Error('Check the capitalization of this Ethereum address.')
    }
  }

  // Read explicit ENS records only. Do not follow off-chain redirects from resolvers.
  const { ensNormalize, namehash } = await import('ethers/hash')
  let name: string
  try {
    name = ensNormalize(value)
    if (!name.includes('.') || name.length > 255) throw Error()
  } catch {
    throw Error('Enter a valid Ethereum address or ENS name.')
  }
  const node = namehash(name).slice(2)
  const resolver = await readAddress(registry, '0x0178b8bf' + node)
  const address = getAddress(await readAddress(resolver, '0x3b3b57de' + node))
  return { address, name }
}

const supported = tokens.map(({ symbol, name, icon }) => ({
  symbol, name, icon,
  contract: catalog.find(t => t.symbol === symbol)?.address,
  decimals: symbol === 'USDC' ? 6 : 18,
}))

type TransferRow = {
  from: string
  to: string
  timestamp: string
  status?: boolean
  value?: string
  tokenAddress?: string
  amount?: string
}

async function transfers(address: string, kind: 'transactions' | 'activity-transfers') {
  const { items }: { items: TransferRow[] } = await api('address/' + address + '/' + kind)
  const entries: Entry[] = []
  const native = kind === 'transactions'
  for (const row of items) {
    const outgoing = row.from?.toLowerCase() === address
    const peer = outgoing ? row.to : row.from
    if (!addressPattern.test(peer) || peer.toLowerCase() === address) continue
    if (!outgoing && row.to?.toLowerCase() !== address) continue
    if (row.status === false || (native && row.status !== true)) continue
    // Never trust a symbol or decimals supplied by an unknown token.
    const token = supported.find(t => native ? t.symbol === 'ETH' : t.contract && t.contract === row.tokenAddress?.toLowerCase())
    const raw = native ? row.value : row.amount
    const time = Date.parse(row.timestamp)
    if (!token || !raw || !/^\d{1,78}$/.test(raw) || !Number.isFinite(time)) continue
    const amount = Number(raw) / 10 ** token.decimals
    if (!amount) continue
    const details = { symbol: token.symbol, time, amount, onchain: true }
    entries.push(outgoing ? { ...details, kind: 'Send', recipient: peer } : { ...details, kind: 'Receive', from: peer })
  }
  return entries
}

export async function loadAccount(input: string) {
  const address = input.toLowerCase()
  if (!addressPattern.test(address)) throw Error('Invalid account address.')
  const data = '0x70a08231' + address.slice(2).padStart(64, '0')
  const [quotes, amounts, history] = await Promise.all([
    snapshot('tokens'),
    Promise.allSettled(supported.map(({ symbol, contract }) => symbol === 'ETH'
      ? rpc('eth_getBalance', [address, 'latest'])
      : rpc('eth_call', [{ to: contract, data }, 'latest']))),
    Promise.allSettled([transfers(address, 'transactions'), transfers(address, 'activity-transfers')]),
  ])
  const balances: Asset[] = []
  for (const [index, { contract, symbol, name, icon, decimals }] of supported.entries()) {
    const result = amounts[index]
    const raw = result.status === 'fulfilled' ? result.value : null
    const quote = quotes.rows.find(row => contract ? row.address === contract : row.symbol === 'WETH')
    const price = symbol === 'ETH' ? quotes.eth : quote?.price
    if (!price || typeof raw !== 'string' || !/^0x[0-9a-f]{1,64}$/i.test(raw)) {
      if (symbol === 'ETH' || symbol === 'USDC') throw Error('Unable to load ' + symbol + ' on mainnet. Try again.')
      continue
    }
    balances.push({ symbol, name, icon, price, change: quote?.change ?? 0, amount: Number(BigInt(raw)) / 10 ** decimals })
  }
  const activity = history.flatMap(result => result.status === 'fulfilled' ? result.value : [])
  activity.sort((a, b) => b.time - a.time)
  const partial = balances.length < supported.length || history.some(result => result.status === 'rejected')
  return { activity, balances, partial }
}
