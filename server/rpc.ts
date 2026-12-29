import { setTimeout as delay } from 'node:timers/promises'
import type { Network } from '../src/network.ts'

const rpcUrls = [
  'https://ethereum-rpc.publicnode.com',
  'https://cloudflare-eth.com',
  'https://eth.drpc.org',
  'https://1rpc.io/eth',
]

function client(urls: string[]) {
  return {
    providers: urls.map((url) => ({ url, next: 0, active: 0, failures: 0 })),
    cache: new Map<string, { expires: number; value: unknown }>(),
    pending: new Map<string, Promise<unknown>>(),
  }
}
type Client = ReturnType<typeof client>
const clients: Record<Network, Client> = {
  mainnet: client(rpcUrls),
  'hegota-devnet-0': client(['https://rpc.hegota-devnet-0.ethpandaops.io']),
  'hegota-devnet-1': client(['https://rpc.hegota-devnet-1.ethpandaops.io']),
}
let id = 0

function remember(cache: Client['cache'], key: string, value: unknown, ttl: number) {
  cache.delete(key)
  cache.set(key, { expires: Date.now() + ttl, value })
  if (cache.size > 128) cache.delete(cache.keys().next().value!)
}

// Rotate by first available slot. Re-check on wakeup so concurrent requests
// also observe a Retry-After received while they were waiting.
async function acquire(providers: Client['providers'], tried: Set<string>, deadline: number) {
  while (Date.now() < deadline) {
    const available = providers.filter((p) => !tried.has(p.url) && p.active < 2)
    const provider = available.sort((a, b) => a.next - b.next)[0]
    const wait = provider ? provider.next - Date.now() : 100
    if (wait > 2000 || Date.now() + wait >= deadline) break
    if (provider && wait <= 0) {
      provider.next = Date.now() + 350
      provider.active++
      return provider
    }
    await delay(wait)
  }
  throw new Error('Public Ethereum RPCs are busy. Try again shortly.')
}

function backoff(header: string | null) {
  if (!header) return 30_000
  const ms = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now()
  return ms > 0 ? ms : 30_000
}

class InvalidCall extends Error {}

async function request(
  providers: Client['providers'], method: string, params: unknown[], close: boolean, optionalDeadline?: number,
) {
  const tried = new Set<string>()
  const deadline = optionalDeadline ?? Date.now() + 12_000
  while (tried.size < providers.length) {
    const provider = await acquire(providers, tried, deadline)
    tried.add(provider.url)
    const requestId = ++id
    try {
      const response = await fetch(provider.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(close && { Connection: 'close' }) },
        body: JSON.stringify({ jsonrpc: '2.0', id: requestId, method, params }),
        signal: AbortSignal.timeout(optionalDeadline ? Math.max(1, deadline - Date.now()) : 5000),
      })
      if (!response.ok) {
        const retry = response.headers.get('retry-after')
        if (response.status === 429 || retry) {
          provider.next = Math.max(provider.next, Date.now() + backoff(retry))
        }
        await response.body?.cancel()
        throw new Error('HTTP error')
      }
      const body = await response.json()
      if (body?.id !== requestId || body.error || !('result' in body)) {
        const error = body?.error
        if (error?.code === -32602) throw new InvalidCall('Invalid RPC parameters.')
        if (error?.code === 3 || /execution reverted/i.test(error?.message)) {
          throw new InvalidCall('Contract call reverted.')
        }
        if (/rate limit|too many requests/i.test(error?.message) || error?.code === -32005) {
          provider.next = Math.max(provider.next, Date.now() + 30_000)
        }
        throw new Error('RPC error')
      }
      provider.failures = 0
      // Public nodes may temporarily disagree at the tip of the chain.
      if (body.result === null && tried.size === 1 && providers.length > 1 && method.startsWith('eth_getBlockBy')) continue
      return body.result
    } catch (error) {
      // Optional enrichment must not put the whole devnet on cooldown if a
      // client lacks block receipts. Explicit rate limits above still apply.
      if (optionalDeadline || error instanceof InvalidCall) throw error
      const penalty = 1000 * 2 ** Math.min(6, ++provider.failures)
      provider.next = Math.max(provider.next, Date.now() + penalty)
    } finally {
      provider.active--
    }
  }
  throw new Error('Could not read from public Ethereum RPCs. Try again shortly.')
}

// The devnet gateway balances across clients with different JSON serializers.
// Retry a sparse type-6 reply on the same network. Never cache an
// incomplete payload, or replace one with fields from another transaction.
type FramePayload = {
  type?: string
  frames?: unknown[]
  frameReceipts?: unknown[]
  payer?: string
  transactions?: FramePayload[]
}

function isPayer(value: unknown): value is string {
  return typeof value === 'string' && /^0x[0-9a-f]{40}$/i.test(value)
}

function incomplete(method: string, data: FramePayload | null) {
  if (method === 'eth_getBlockReceipts') {
    return !Array.isArray(data) || !data.length || data.some(r => Number(r?.type) === 6 && !isPayer(r.payer))
  }
  if (!data) return false
  if (method.startsWith('eth_getBlockBy')) {
    return data.transactions?.some(tx => Number(tx.type) === 6 && !tx.frames?.length) ?? false
  }
  if (Number(data.type) !== 6) return false
  if (method === 'eth_getTransactionReceipt') return !data.frameReceipts?.length || !data.payer
  return method === 'eth_getTransactionByHash' && !data.frames?.length
}

export async function rpc(method: string, params: unknown[] = [], network: Network = 'mainnet'): Promise<unknown> {
  const { cache, pending, providers } = clients[network]
  const key = JSON.stringify([method, params])
  const hit = cache.get(key)
  if (hit && hit.expires > Date.now()) return hit.value
  const inFlight = pending.get(key)
  if (inFlight) return inFlight
  if (pending.size >= 40) throw new Error('Too many requests. Try again shortly.')

  // Keep-alive can pin repeated attempts to the same devnet client. Close
  // connections for frame-bearing reads so a retry can reach a different node.
  // Give fee payer lookup a single budget including queue time and any retry.
  const blockReceipts = method === 'eth_getBlockReceipts'
  const deadline = blockReceipts ? Date.now() + 1800 : undefined
  const close = network !== 'mainnet' && (blockReceipts || method.startsWith('eth_getTransaction') || params[1] === true)
  const promise = request(providers, method, params, close, deadline)
    .then(async (result) => {
      const original = result
      let retries = blockReceipts ? 2 : 1
      while (network !== 'mainnet' && incomplete(method, result)) {
        if (retries === 0) return original
        retries--
        const retry = await request(providers, method, params, true, deadline).catch(() => null)
        if (!retry) return original
        result = retry
      }
      const byNumber = method === 'eth_getBlockByNumber' && /^0x/.test(String(params[0]))
      const immutable = method === 'eth_getBlockByHash' || blockReceipts
      // Short-lived at the head, longer for block reads. Never pin missing data.
      if (result !== null) {
        remember(cache, key, result, immutable ? 180_000 : byNumber ? 90_000 : 4000)
        const latest = method === 'eth_getBlockByNumber' && params[0] === 'latest' && result.number
        if ((byNumber || latest) && params[1] && Array.isArray(result.transactions)) {
          // Reuse the numbered block for subsequent Activity pages at the same height.
          const number = byNumber ? params[0] : result.number
          if (latest) remember(cache, JSON.stringify([method, [number, true]]), result, 90_000)
          const hashes = result.transactions.map((tx: { hash: string }) => tx.hash)
          remember(cache, JSON.stringify([method, [number, false]]), { ...result, transactions: hashes }, 90_000)
        }
      }
      return result
    })
    .finally(() => pending.delete(key))
  pending.set(key, promise)
  return promise
}

type BlockTransaction = { hash: string; type?: string; frames?: unknown[] }
type ActivityTransaction = BlockTransaction & { timestamp: string; payer?: string }
type Block = {
  number: string
  timestamp: string
  hash: string
  parentHash: string
  transactions: BlockTransaction[] | string[]
}
const hex = (height: number) => '0x' + height.toString(16)

// https://config.hegota-devnet-1.ethpandaops.io/el/genesis.json (bogotaTime)
// Genesis precedes Frames. Wait for a post-fork head before moving new visits.
const bogotaTime = 1798564140
export async function hegotaNetwork(): Promise<Network> {
  if (Date.now() < bogotaTime * 1000) return 'hegota-devnet-0'
  const head = (await rpc('eth_getBlockByNumber', ['latest', false], 'hegota-devnet-1')) as Block | null
  return Number(head?.timestamp) >= bogotaTime ? 'hegota-devnet-1' : 'hegota-devnet-0'
}

export async function recent(start?: number, network: Network = 'mainnet', activity = false) {
  const read = async (number: string, full: boolean) => {
    const block = (await rpc('eth_getBlockByNumber', [number, full], network)) as Block | null
    if (!block?.number || (number !== 'latest' && block.number !== number) || !Array.isArray(block.transactions)) {
      throw new Error('Waiting for nodes to sync. Try again shortly.')
    }
    return block
  }
  // Avoid racing different clients for height and block while devnets sync.
  if (activity && network !== 'mainnet') {
    return sliceActivity(await read(start == null ? 'latest' : hex(start), true), 0, network)
  }
  const height = start ?? Number(await rpc('eth_blockNumber', [], network))
  if (!Number.isSafeInteger(height) || height < 0) throw new Error('Invalid block height.')
  const raw = await Promise.all(Array.from({ length: Math.min(10, height + 1) }, (_, i) => read(hex(height - i), i === 0)))
  // Invalidate headers across a possible reorg instead of serving a broken chain.
  if (raw.some((block, i) => i && raw[i - 1].parentHash !== block.hash)) {
    for (const block of raw) {
      for (const full of [true, false]) {
        clients[network].cache.delete(JSON.stringify(['eth_getBlockByNumber', [block.number, full]]))
      }
    }
    throw new Error('Nodes disagree on recent blocks. Try again shortly.')
  }
  const blocks = raw.map(({ transactions, ...block }) => ({
    ...block,
    transactionCount: transactions.length,
  }))
  const transactions = []
  for (const [i, block] of raw.entries()) {
    if (transactions.length === 20) break
    if (!block.transactions.length) continue
    const full = i === 0 ? block : await read(block.number, true)
    for (const tx of full.transactions.slice(0, 20 - transactions.length)) {
      if (typeof tx !== 'string') transactions.push({ ...tx, timestamp: full.timestamp })
    }
  }
  return { blocks, transactions }
}

// Slice on the server so scrolling a busy block never sends its entire
// calldata to the browser again for every group of visible rows.
export async function activityPage(height: number, offset: number, expected: string, network: Network = 'mainnet') {
  const number = hex(height)
  const block = (await rpc('eth_getBlockByNumber', [number, true], network)) as Block | null
  if (!block || block.number !== number || block.hash !== expected)
    throw new Error('The chain changed. Continue live activity to refresh.')
  return sliceActivity(block, offset, network)
}

async function sliceActivity(block: Block, offset: number, network: Network) {
  const { transactions, ...header } = block
  if (offset > transactions.length) throw new Error('Invalid transaction offset.')
  const page = transactions.slice(offset, offset + 20).map((tx): ActivityTransaction => {
    if (typeof tx === 'string') throw new Error('Missing transaction data.')
    return { ...tx, timestamp: block.timestamp }
  })
  // A sender can delegate payment. Match the receipt to the pinned block
  // and transaction, never by array position or by inspecting frame targets.
  const framed = page.filter(tx => Number(tx.type) === 6 || tx.frames?.length)
  if (network !== 'mainnet' && framed.length) {
    const receipts = await rpc('eth_getBlockReceipts', [block.hash], network).catch(() => null)
    const payers = new Map<string, string>()
    if (Array.isArray(receipts)) {
      for (const receipt of receipts) {
        if (receipt?.blockHash !== block.hash || !isPayer(receipt.payer)) continue
        payers.set(receipt.transactionHash, receipt.payer)
      }
    }
    for (const tx of framed) tx.payer = payers.get(tx.hash)
  }
  return {
    blocks: [{ ...header, transactionCount: transactions.length }],
    transactions: page,
  }
}
