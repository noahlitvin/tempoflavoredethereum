import { useEffect, useLayoutEffect, useState } from 'react'
import { State, api, useData } from './shared'
import { useScrollEnd } from './useScrollEnd'

type Page<T> = { items: T[]; next: string | null }

// The caller keys the list by address and tab. Freeze live updates on scroll
// so new transfers cannot displace a reader looking through older rows.
export function useIndexedRows<T>(path: string, key: (row: T) => string, refresh = 0) {
  const [live, setLive] = useState(true)
  const [page, setPage] = useState<Page<T>>()
  const [cursor, request] = useState('')
  const url = path + '?cursor='
  const head = useData<Page<T>>(live ? url : '', () => api(url), refresh)
  const older = useData<Page<T>>(cursor, () => api(url + encodeURIComponent(cursor)))
  const error = cursor ? older.error : head.error

  useLayoutEffect(() => {
    if (!head.data) return
    setPage(head.data)
    request('')
  }, [head.data])

  useEffect(() => {
    if (!refresh || !live || !page) return
    const pause = () => {
      if (window.scrollY > 12) setLive(false)
    }
    window.addEventListener('scroll', pause, { passive: true })
    return () => window.removeEventListener('scroll', pause)
  }, [refresh, live, !!page])

  useLayoutEffect(() => {
    const batch = older.data
    if (!cursor || !batch || !page) return
    // A moving index can return the last transfer again at a page boundary.
    const seen = new Set(page.items.map(key))
    const items = [...page.items]
    for (const row of batch.items) {
      const id = key(row)
      if (seen.has(id)) continue
      seen.add(id)
      items.push(row)
    }
    const advanced = items.length > page.items.length && batch.next !== cursor
    setPage({ items, next: advanced ? batch.next : null })
    request('')
  }, [cursor, older.data, page, key])

  const end = useScrollEnd(!cursor && !error && page?.next, () => {
    if (page?.next) request(page.next)
  })

  function toggle() {
    if (!live) {
      window.scrollTo(0, 0)
      request('')
    }
    setLive(!live)
  }

  const items = page?.items
  const table = {
    loading: (!page || !!cursor) && !error,
    ghostCount: 16,
    after: error ? (
      <State error={error} retry={cursor ? older.retry : head.retry} />
    ) : (
      <div ref={end} style={{ height: 1 }} />
    ),
  }
  return { items, live, toggle, table }
}
