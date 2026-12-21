import { setTimeout as delay } from 'node:timers/promises'

export type SnapshotSource = <Raw, T>(url: string, project: (data: Raw) => T) => Promise<T>

// Retry transient failures without sending another request on a rate limit.
async function readJson(url: string) {
  for (let attempt = 0; ; attempt++) {
    let response
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(45_000) })
      if (response.ok) return await response.json()
      await response.body?.cancel()
    } catch (error) {
      if (attempt >= 2) throw error
    }
    if (response && !response.ok && (response.status < 500 || attempt >= 2)) {
      throw new Error('HTTP ' + response.status)
    }
    await delay(1000 * 2 ** attempt)
  }
}

function rowCount(value: unknown): number {
  if (!value || typeof value !== 'object') return 0
  if (value instanceof Map) return value.size
  if (Array.isArray(value)) return value.length
  if ('bySlug' in value) return rowCount(value.bySlug)
  if ('ranked' in value) return rowCount(value.ranked)
  return Object.keys(value).length
}

// Keep at most three requests in flight. After a failure, skip queued requests
// and let the caller wait for the remaining in-flight requests before exiting.
export function snapshotSource(coverage: Record<string, number>) {
  const slots: Promise<unknown>[] = Array.from({ length: 3 }, () => Promise.resolve())
  let failure: Error | undefined
  const source: SnapshotSource = (url, project) => {
    const { hostname, pathname, search } = new URL(url)
    const key = hostname + (hostname === 'coins.llama.fi' ? '/' + pathname.split('/')[1] : pathname)
      + (hostname === 'api.llama.fi' ? search : '')
    const result = slots.shift()!.then(async () => {
      if (failure) throw failure
      try {
        const value = project(await readJson(url))
        const count = rowCount(value)
        if (!count) throw new Error('no usable rows')
        coverage[key] = count
        return value
      } catch (error) {
        failure ??= new Error(key + ' failed: ' + (error instanceof Error ? error.message : error))
        throw failure
      }
    })
    slots.push(result.catch(() => {}))
    return result
  }
  return { source, drain: () => Promise.all(slots) }
}
