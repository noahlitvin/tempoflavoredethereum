import type { IncomingMessage, ServerResponse } from 'node:http'
import { isNetwork, resolveNetwork } from '../src/network.ts'
import { activityPage, hegotaNetwork, recent, rpc } from './rpc.ts'

const address = /^0x[0-9a-f]{40}$/i
const hash = /^0x[0-9a-f]{64}$/i
const height = /^(latest|finalized|safe|earliest|0x[0-9a-f]{1,16})$/i

export function valid(method: string, params: unknown[]) {
  if (!Array.isArray(params)) return false
  const [a, b] = params
  if (method === 'eth_blockNumber' || method === 'eth_chainId' || method === 'eth_gasPrice')
    return !params.length
  if (typeof a === 'string' && params.length === 1)
    return ['eth_getTransactionReceipt', 'eth_getTransactionByHash'].includes(method) && hash.test(a)
  if (params.length !== 2) return false
  if (method === 'eth_call' && a && typeof a === 'object') {
    const call = a as Record<string, unknown>
    return (
      b === 'latest' &&
      Object.keys(a).length === 2 &&
      typeof call.to === 'string' &&
      address.test(call.to) &&
      typeof call.data === 'string' &&
      /^0x(06fdde03|95d89b41|313ce567|18160ddd|dd62ed3e(?:0{24}[0-9a-f]{40}){2}|(?:70a08231|0178b8bf|3b3b57de)[0-9a-f]{64})$/i.test(call.data)
    )
  }
  if (typeof a !== 'string') return false
  if (method === 'eth_getBlockByHash') return hash.test(a) && typeof b === 'boolean'
  if (method === 'eth_getBlockByNumber') return height.test(a) && typeof b === 'boolean'
  return (
    ['eth_getCode', 'eth_getBalance', 'eth_getTransactionCount'].includes(method) &&
    address.test(a) &&
    b === 'latest'
  )
}

class BadRequest extends Error {}

type Request = IncomingMessage & { body?: unknown }

async function requestBody(req: Request, limit: number) {
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json')
    throw new BadRequest('Expected JSON.')
  if (Number(req.headers['content-length']) > limit) throw new BadRequest('Request too large')

  // Vercel exposes parsed JSON via a getter. Vite and plain Node provide a stream.
  try {
    let body = req.body
    if (body === undefined) {
      req.setEncoding('utf8')
      let json = ''
      for await (const chunk of req) {
        json += chunk
        if (Buffer.byteLength(json) > limit) throw new BadRequest('Request too large')
      }
      body = JSON.parse(json)
    } else if (Buffer.byteLength(JSON.stringify(body)) > limit) {
      throw new BadRequest('Request too large')
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequest('Expected a JSON object.')
    return body
  } catch (error) {
    if (error instanceof BadRequest) throw error
    throw new BadRequest('Expected JSON.')
  }
}

function route(req: Request) {
  // Accept the original path and the path forwarded by the hosting rewrite.
  const url = new URL(req.url || '/', 'http://localhost')
  if (url.pathname === '/api/live') {
    const paths = url.searchParams.getAll('path')
    if (paths.length !== 1 || !/^[a-z0-9/-]+$/i.test(paths[0])) throw new BadRequest('Invalid API path.')
    url.pathname = '/' + paths[0]
    url.searchParams.delete('path')
  } else if (url.pathname.startsWith('/api/')) {
    url.pathname = url.pathname.slice(4)
  }
  return url
}

export async function handle(req: Request, url = route(req)) {
  const path = url.pathname
  const networks = url.searchParams.getAll('network')
  const network = resolveNetwork(networks[0] ?? 'mainnet')
  if (networks.length > 1 || !isNetwork(network)) throw new BadRequest('Unsupported network.')
  if (path === '/rpc' && req.method === 'POST') {
    const { method, params } = (await requestBody(req, 2048)) as { method: string; params: unknown[] }
    if (valid(method, params)) return rpc(method, params, network)
  }
  if (req.method === 'GET' && path === '/recent') {
    const h = url.searchParams.get('height')
    if (h === null || /^\d{1,10}$/.test(h))
      return recent(h === null ? undefined : Number(h), network, url.searchParams.get('activity') === '1')
  }
  const page = path.match(/^\/activity\/(\d{1,10})\/(\d{1,6})\/(0x[0-9a-f]{64})$/)
  if (req.method === 'GET' && page) return activityPage(Number(page[1]), Number(page[2]), page[3], network)
  if (network !== 'mainnet') throw new BadRequest('Unsupported request for this network.')
  if (req.method === 'GET' && path === '/hegota') return hegotaNetwork()
  const target = path.match(/^\/contract\/(0x[0-9a-f]{40})$/i)
  if (target && (req.method === 'GET' || req.method === 'POST')) {
    const body = req.method === 'POST' ? await requestBody(req, 65536) : null
    const id = target[1].toLowerCase()
    const [{ contract }, { functionsFor, query }] = await Promise.all([
      import('./contract.ts'),
      import('./interact.ts'),
    ])
    const { abi, ...metadata } = await contract(id)
    const { fragments, functions, fallback } = functionsFor(abi, url.searchParams.get('token') === '1')
    if (body) return query(id, fragments, body as { signature: string; args: string[] })
    return { ...metadata, functions, fallback }
  }
  if (req.method !== 'GET') throw new BadRequest('Unsupported request.')
  const detail = path.match(/^\/address\/(0x[0-9a-f]{40})\/([a-z-]+)$/i)
  if (detail) {
    const { addressData } = await import('./address.ts')
    return addressData(detail[1], detail[2], url.searchParams.get('cursor') || '')
  }
  throw new BadRequest('Unsupported request.')
}

// Only public, successful GETs are reusable by the CDN. Never cache calls with a
// request body or error replies. Keep the head cache shorter than one block.
function cacheSeconds(url: URL) {
  if (url.pathname === '/hegota') return 10
  if (url.pathname === '/recent') return url.searchParams.has('height') ? 60 : 4
  if (url.pathname.startsWith('/activity/')) return 60
  if (url.pathname.startsWith('/contract/')) return 60
  if (url.pathname.startsWith('/address/')) return url.searchParams.get('cursor') ? 60 : 15
  return 0
}

export async function serve(req: Request, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  try {
    const url = route(req)
    const json = JSON.stringify(await handle(req, url))
    const seconds = req.method === 'GET' ? cacheSeconds(url) : 0
    if (seconds) res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=' + seconds)
    res.end(json)
  } catch (error) {
    res.statusCode = error instanceof BadRequest ? 400 : 502
    res.end(JSON.stringify({ error: error instanceof Error ? error.message : 'Data unavailable' }))
  }
}
