import { setTimeout as sleep } from 'node:timers/promises'

type Verified = {
  abi: Record<string, unknown>[]
  implementation?: string
}

const addressPattern = /^0x[0-9a-f]{40}$/i
const cache = new Map<string, { expires: number; value: Promise<Verified | null> }>()
let next = 0
let backoff = 0

// Sourcify resolves proxies against the current chain, so cache those results briefly.
// https://docs.sourcify.dev/blog/apiv2-lookup-endpoints/
async function lookup(id: string): Promise<Verified | null> {
  const start = Math.max(Date.now(), next)
  if (Date.now() < backoff || start - Date.now() > 2000) return null
  next = start + 500
  if (start > Date.now()) await sleep(start - Date.now())
  if (Date.now() < backoff) return null

  const response = await fetch(
    'https://sourcify.dev/server/v2/contract/1/' + id + '?fields=abi,proxyResolution',
    {
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    },
  )
  if (!response.ok) {
    const retry = response.headers.get('retry-after')
    if (response.status === 429 || retry) {
      const until = retry && /^\d+$/.test(retry) ? Date.now() + Number(retry) * 1000 : Date.parse(retry ?? '')
      backoff = Math.max(backoff, until > Date.now() ? until : Date.now() + 60_000)
    }
    await response.body?.cancel()
    return null
  }
  const { chainId, address, match, abi, proxyResolution } = await response.json()
  if (
    chainId !== '1' ||
    address?.toLowerCase() !== id ||
    (match !== 'match' && match !== 'exact_match') ||
    !Array.isArray(abi) ||
    !abi.every((item) => typeof item?.type === 'string') ||
    typeof proxyResolution?.isProxy !== 'boolean'
  )
    return null
  if (!proxyResolution.isProxy) return abi.length ? { abi } : null

  // A diamond can route to many implementations. Never pick one arbitrarily.
  const targets = proxyResolution.implementations
  if (!Array.isArray(targets) || targets.length !== 1) return null
  const target = targets[0]?.address
  if (typeof target !== 'string' || !addressPattern.test(target) || target.toLowerCase() === id) return null
  return { abi, implementation: target.toLowerCase() }
}

function verified(id: string) {
  const hit = cache.get(id)
  if (hit && hit.expires > Date.now()) return hit.value
  const value = lookup(id).catch(() => null)
  const entry = { value, expires: Date.now() + 60_000 }
  cache.set(id, entry)
  if (cache.size > 128) cache.delete(cache.keys().next().value!)
  void value.then((record) => {
    if (record && !record.implementation) entry.expires = Date.now() + 5 * 60_000
  })
  return value
}

export async function contract(address: string) {
  if (!addressPattern.test(address)) throw new Error('Invalid Ethereum address.')
  const id = address.toLowerCase()
  const initial = await verified(id)
  const implementation = initial?.implementation
  const target = implementation ? await verified(implementation) : initial
  // Expose only the implementation interface. The caller still reads the original address.
  if (!target || target.implementation) return { abi: [], source: null, link: null }
  return {
    abi: target.abi,
    source: 'Sourcify',
    link: 'https://repo.sourcify.dev/1/' + (implementation ?? id),
    implementation,
  }
}
