import { useState, useEffect, useRef, useSyncExternalStore } from 'react'
import { onChain, useChain, type Network } from './useChain'
import { Link } from 'react-router-dom'
import { Check, Copy as CopyIcon, LoaderCircle } from 'lucide-react'

export async function api(path: string, body?: unknown, signal?: AbortSignal) {
  const response = await fetch(
    '/api/' + path,
    body
      ? {
          signal,
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : { signal },
  )
  const value = await response.json()
  if (!response.ok) throw Error(value.error || 'Data unavailable. Please try again.')
  return value
}
export function rpc(method: string, params: unknown[] = [], network: Network = 'mainnet') {
  return api(onChain('rpc', network), { method, params })
}

export function useData<T = any>(key: string, fetcher: () => Promise<T>, intervalMs = 0) {
  const [state, set] = useState<{ key: string; data?: T; error: string }>({ key, error: '' })
  const [tick, reload] = useState(0)
  const latest = useRef(fetcher)
  latest.current = fetcher
  useEffect(() => {
    let stale = false,
      timer: number
    async function load() {
      try {
        const data = await latest.current()
        if (!stale) set({ key, data, error: '' })
      } catch (e) {
        if (!stale)
          set((prev) => ({
            key,
            data: prev.key === key ? prev.data : undefined,
            error: e instanceof Error ? e.message : 'Data unavailable',
          }))
      }
      if (intervalMs && !stale) timer = window.setTimeout(load, intervalMs)
    }
    if (key) void load()
    return () => {
      stale = true
      window.clearTimeout(timer)
    }
  }, [key, tick, intervalMs])
  return {
    data: key === state.key ? state.data : undefined,
    error: key === state.key ? state.error : '',
    retry: () => {
      set((previous) => (previous.key === key ? { ...previous, error: '' } : { key, error: '' }))
      reload((x) => x + 1)
    },
  }
}
export function State({ error, retry }: { error: string; retry: () => void }) {
  return (
    <div className="load-state" role="status">
      {error ? (
        <>
          {error}
          <button className="btn" onClick={retry}>
            Retry
          </button>
        </>
      ) : (
        <>
          <LoaderCircle className="spin" size={18} /> Loading…
        </>
      )}
    </div>
  )
}
export function Copy({ value, label }: { value: string; label?: string }) {
  const [done, mark] = useState(false)
  return (
    <button
      className="icon copy"
      type="button"
      aria-label={done ? 'Copied' : 'Copy ' + value}
      data-tooltip={done ? 'Copied' : 'Copy'}
      onClick={async (e) => {
        e.stopPropagation()
        try {
          await navigator.clipboard.writeText(value)
          mark(true)
          setTimeout(() => mark(false), 1300)
        } catch {
          window.prompt('Copy this value', value)
        }
      }}
    >
      {label}
      {done ? <Check size={14} /> : <CopyIcon size={14} />}
    </button>
  )
}
export function short(s: string) {
  return s?.length > 17 ? s.slice(0, 8) + '…' + s.slice(-6) : s
}
type Identifier = { value: string; compact?: boolean; detail?: boolean }

// Rows keep four digits on either side. Stacked details can show more of the same ID.
export function Short({ value, compact, detail }: Identifier) {
  if (compact && value.length > 17) {
    return (
      <span className="compact-id">
        {value.slice(0, 6)}
        <span>{value.slice(6, 8)}</span>…<span>{value.slice(-6, -4)}</span>
        {value.slice(-4)}
      </span>
    )
  }
  if (detail && value.length > 23) {
    return (
      <span className="detail-id">
        {value.slice(0, 8)}
        <span className="id-extra">{value.slice(8, 12)}</span>
        <span className="id-gap">…</span>
        <span className="id-middle">{value.slice(12, -10)}</span>
        <span className="id-extra">{value.slice(-10, -6)}</span>
        {value.slice(-6)}
      </span>
    )
  }
  return short(value)
}

export function Hash({ value, to, ...format }: Identifier & { to: string }) {
  return (
    <Link className="mono" data-tooltip={value} to={to}>
      <Short value={value} {...format} />
    </Link>
  )
}
export function Address({ value, ...format }: Identifier) {
  const network = useChain()
  if (!value) return <>Contract creation</>
  return (
    <Link data-tooltip={value} to={onChain('/address/' + value, network)} className="address-link mono">
      <i
        style={{
          background:
            'radial-gradient(circle at 25% 20%, white, hsl(' +
            parseInt(value.slice(2, 6), 16) +
            ' 75% 65%) 55%, hsl(' +
            parseInt(value.slice(-4), 16) +
            ' 55% 36%))',
        }}
      />
      <Short value={value} {...format} />
    </Link>
  )
}
// Infinite lists share one clock instead of starting one timer per transaction.
const ticks = new Set<() => void>()
let clock: number | undefined
let nowMs = Date.now()
function subscribeTick(notify: () => void) {
  if (ticks.size === 0) {
    nowMs = Date.now()
    clock = window.setInterval(() => {
      nowMs = Date.now()
      ticks.forEach((tick) => tick())
    }, 3000)
  }
  ticks.add(notify)
  return () => {
    ticks.delete(notify)
    if (ticks.size === 0) window.clearInterval(clock)
  }
}
export function Time({ value }: { value: string | number }) {
  const now = useSyncExternalStore(subscribeTick, () => nowMs)
  const timestamp = Number(value) * 1000
  if (!Number.isFinite(timestamp)) return <>—</>
  const age = Math.max(0, Math.floor((now - timestamp) / 1000))
  const date = new Date(timestamp)
  const [n, unit] =
    age < 60
      ? [age, 'second']
      : age < 3600
        ? [Math.floor(age / 60), 'minute']
        : age < 86400
          ? [Math.floor(age / 3600), 'hour']
          : [Math.floor(age / 86400), 'day']
  return (
    <time dateTime={date.toISOString()} tabIndex={0} data-tooltip={date.toLocaleString()}>
      {n} {unit}
      {n === 1 ? '' : 's'} ago
    </time>
  )
}
export function units(raw: string, decimals = 18, precision = 6) {
  if (!raw || raw === '0x') return '—'
  const amount = BigInt(raw)
  const base = 10n ** BigInt(decimals)
  const tail = (amount % base).toString().padStart(decimals, '0').slice(0, precision).replace(/0+$/, '')
  if (amount > 0n && amount < base && !tail && precision) return '<0.' + '0'.repeat(precision - 1) + '1'
  return (amount / base).toLocaleString('en-US') + (tail ? '.' + tail : '')
}
export function Logo({ url, name }: { url: string; name: string }) {
  const [missing, hide] = useState(false)
  return missing || !url ? (
    <span className="letter">{name[0]}</span>
  ) : (
    <img
      loading="lazy"
      referrerPolicy="no-referrer"
      src={url}
      onError={() => hide(true)}
      width={24}
      height={24}
      alt=""
    />
  )
}

type LogoToken = { address: string; symbol: string }
// Bundle carousel icons and tokens with unreliable third-party image URLs.
const localPngs = new Set([
  'AAVE', 'ENA', 'EURC', 'GOOGLc', 'LDO', 'NVDAon', 'TSLAx', 'UNI', 'USDC', 'USDS', 'USDT', 'wstETH',
])

export function tokenLogoUrl({ symbol, address }: LogoToken) {
  if (localPngs.has(symbol)) return '/brand/tokens/' + symbol + '.png'
  if (symbol === 'AAPL') return '/brand/aapl.svg'
  if (symbol === 'BOLD') return '/brand/tokens/BOLD.svg'
  if (['AAPLon', 'TSLAon', 'GOOGLon'].includes(symbol))
    return 'https://cdn.ondo.finance/tokens/logos/' + symbol.toLowerCase() + '_160x160.png'
  return 'https://tokens.1inch.io/' + address + '.png'
}

export function TokenLogo({ token }: { token: LogoToken }) {
  return <Logo url={tokenLogoUrl(token)} name={token.symbol} />
}
