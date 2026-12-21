// Plain Ethereum RPC has no index by address. Use Routescan's keyless data API.
// https://docs.routescan.io/plans-and-limits/rate-limits
import { setTimeout as sleep } from 'node:timers/promises'

type Page = { items: unknown[]; next: string | null }
const cache = new Map<string, { value: Promise<Page>; expires: number }>()
const validToken = /^[A-Za-z0-9_-]{1,1024}$/
let nextStart = 0
let backoff = 0
let dailyReset = 0
let calls = 0

async function load(url: URL): Promise<Page> {
  // Space starts by at least half a second, with a small bounded queue.
  const start = Math.max(Date.now(), nextStart)
  if (start - Date.now() > 3500) throw Error('Routescan is busy. Retry in a few seconds.')
  nextStart = start + 550
  await sleep(Math.max(0, start - Date.now()))
  if (Date.now() > dailyReset) {
    dailyReset = Date.now() + 86400000
    calls = 0
  }
  const rateMessage = 'Routescan has reached its free limit. Please try again later.'
  if (Date.now() < backoff || calls >= 10000) throw Error(rateMessage)
  calls++
  const res = await fetch(url, { signal: AbortSignal.timeout(10000), redirect: 'error' })
  if (res.status === 429) {
    const retry = res.headers.get('retry-after')
    backoff = Math.max(backoff, Date.now() + (Number(retry) || 60) * 1000, Date.parse(retry ?? '') || 0)
    throw Error(rateMessage)
  }
  if (!res.ok) throw Error('Routescan data unavailable. Please try again later.')
  const page = await res.json()
  if (!Array.isArray(page.items)) throw Error('Routescan returned an unexpected response.')
  const next = page.link?.nextToken
  return { items: page.items, next: typeof next === 'string' && validToken.test(next) ? next : null }
}

export async function addressData(address: string, kind: string, cursor = ''): Promise<Page> {
  if (!/^0x[a-fA-F0-9]{40}$/.test(address) || (cursor !== '' && !validToken.test(cursor))) {
    throw Error('Invalid Ethereum address or page cursor.')
  }
  const base = 'https://api.routescan.io/v2/network/mainnet/evm/1/'
  const id = address.toLowerCase()
  let url: URL
  switch (kind) {
    case 'transactions':
      url = new URL(base + 'address/' + id + '/transactions')
      break
    case 'holdings':
      url = new URL(base + 'address/' + id + '/erc20-holdings')
      break
    case 'activity-transfers':
      url = new URL(base + 'address/' + id + '/erc20-transfers')
      break
    case 'transfers':
      url = new URL(base + 'erc20-transfers')
      url.searchParams.set('tokenAddress', id)
      break
    default:
      throw Error('Unsupported address query.')
  }
  url.searchParams.set('limit', '20')
  if (cursor) url.searchParams.set('next', cursor)
  const key = url.href
  const hit = cache.get(key)
  if (hit && hit.expires > Date.now()) return hit.value
  if (cache.size >= 128) cache.delete(cache.keys().next().value!)
  const value = load(url).catch((error) => {
    cache.delete(key)
    throw error
  })
  cache.set(key, { value, expires: Date.now() + (cursor ? 120000 : 30000) })
  return value
}
