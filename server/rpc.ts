import { setTimeout as delay } from 'node:timers/promises'

const rpcUrls = [
  'https://ethereum-rpc.publicnode.com',
  'https://cloudflare-eth.com',
  'https://eth.drpc.org',
  'https://1rpc.io/eth',
]

const providers = rpcUrls.map((url) => ({ url, next: 0, active: 0, failures: 0 }))
const cache = new Map<string, { expires: number; value: unknown }>()
const pending = new Map<string, Promise<unknown>>()
let id = 0

function remember(key: string, value: unknown, ttl: number) {
  cache.delete(key)
  cache.set(key, { expires: Date.now() + ttl, value })
  if (cache.size > 128) cache.delete(cache.keys().next().value!)
}

// Rotate by first available slot. Re-check on wakeup so concurrent requests
// also observe a Retry-After received while they were waiting.
async function acquire(tried: Set<string>, deadline: number) {
  while (Date.now() < deadline) {
    const available = providers.filter((p) => !tried.has(p.url) && p.active < 2)
    const provider = available.sort((a, b) => a.next - b.next)[0]
    const wait = provider ? provider.next - Date.now() : 100
    if (wait > 2000) break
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

async function request(method: string, params: unknown[]) {
  const tried = new Set<string>()
  const deadline = Date.now() + 12_000
  while (tried.size < providers.length) {
    const provider = await acquire(tried, deadline)
    tried.add(provider.url)
    const requestId = ++id
    try {
      const response = await fetch(provider.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: requestId, method, params }),
        signal: AbortSignal.timeout(5000),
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
      if (body.result === null && tried.size === 1 && method.startsWith('eth_getBlockBy')) continue
      return body.result
    } catch (error) {
      if (error instanceof InvalidCall) throw error
      const penalty = 1000 * 2 ** Math.min(6, ++provider.failures)
      provider.next = Math.max(provider.next, Date.now() + penalty)
    } finally {
      provider.active--
    }
  }
  throw new Error('Could not read from public Ethereum RPCs. Try again shortly.')
}

export async function rpc(method: string, params: unknown[] = []): Promise<unknown> {
  const key = JSON.stringify([method, params])
  const hit = cache.get(key)
  if (hit && hit.expires > Date.now()) return hit.value
  const inFlight = pending.get(key)
  if (inFlight) return inFlight
  if (pending.size >= 40) throw new Error('Too many requests. Try again shortly.')

  const promise = request(method, params)
    .then((result) => {
      const byNumber = method === 'eth_getBlockByNumber' && /^0x/.test(String(params[0]))
      const immutable = method === 'eth_getBlockByHash'
      // Short-lived at the head, longer for block reads. Never pin missing data.
      if (result !== null) {
        remember(key, result, immutable ? 180_000 : byNumber ? 90_000 : 4000)
        if (byNumber && params[1] && Array.isArray(result.transactions)) {
          const hashes = result.transactions.map((tx: { hash: string }) => tx.hash)
          remember(JSON.stringify([method, [params[0], false]]), { ...result, transactions: hashes }, 90_000)
        }
      }
      return result
    })
    .finally(() => pending.delete(key))
  pending.set(key, promise)
  return promise
}

type Block = {
  number: string
  timestamp: string
  hash: string
  parentHash: string
  transactions: { hash: string }[] | string[]
}
const hex = (height: number) => '0x' + height.toString(16)

export async function recent(start?: number) {
  const height = start ?? Number(await rpc('eth_blockNumber'))
  if (!Number.isSafeInteger(height) || height < 0) throw new Error('Invalid mainnet height.')
  const read = async (index: number, full: boolean) => {
    const number = hex(height - index)
    const block = (await rpc('eth_getBlockByNumber', [number, full])) as Block | null
    if (block?.number !== number || !Array.isArray(block.transactions)) {
      throw new Error('Waiting for mainnet nodes to sync. Try again shortly.')
    }
    return block
  }
  const raw = await Promise.all(Array.from({ length: Math.min(10, height + 1) }, (_, i) => read(i, i === 0)))
  // Invalidate headers across a possible reorg instead of serving a broken chain.
  if (raw.some((block, i) => i && raw[i - 1].parentHash !== block.hash)) {
    for (const block of raw) {
      for (const full of [true, false]) {
        cache.delete(JSON.stringify(['eth_getBlockByNumber', [block.number, full]]))
      }
    }
    throw new Error('Mainnet nodes disagree on recent blocks. Try again shortly.')
  }
  const blocks = raw.map(({ transactions, ...block }) => ({
    ...block,
    transactionCount: transactions.length,
  }))
  const transactions = []
  for (const [i, block] of raw.entries()) {
    if (transactions.length === 20) break
    if (!block.transactions.length) continue
    const full = i === 0 ? block : await read(i, true)
    for (const tx of full.transactions.slice(0, 20 - transactions.length)) {
      if (typeof tx !== 'string') transactions.push({ ...tx, timestamp: full.timestamp })
    }
  }
  return { blocks, transactions }
}

// Slice on the server so scrolling a busy block never sends its entire
// calldata to the browser again for every group of visible rows.
export async function activityPage(height: number, offset: number, expected: string) {
  const number = hex(height)
  const block = (await rpc('eth_getBlockByNumber', [number, true])) as Block | null
  if (!block || block.number !== number || block.hash !== expected)
    throw new Error('The chain changed. Continue live activity to refresh.')
  const { transactions, ...header } = block
  if (offset > transactions.length) throw new Error('Invalid transaction offset.')
  return {
    blocks: [{ ...header, transactionCount: transactions.length }],
    transactions: transactions.slice(offset, offset + 20).map((tx) => {
      if (typeof tx === 'string') throw new Error('Missing transaction data.')
      return { ...tx, timestamp: block.timestamp }
    }),
  }
}
