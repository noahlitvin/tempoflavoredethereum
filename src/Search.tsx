import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Box, BookText, Activity, Wallet, Coins, ChartLine, CornerDownLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { usePreviewToast } from './PreviewToast'
import { networks, onChain, useChain, type Network } from './useChain'
import { docsUrl } from './project'
import { catalog } from './catalog'
import { snapshot } from './snapshots'
import { rpc, short, units, TokenLogo } from './shared'

type Option = {
  label: string
  detail: string
  path: string
  icon: typeof Box
  token?: (typeof catalog)[number]
  answer?: () => Promise<string>
}
function suggestions(input: string, network: Network) {
  const devnet = network !== 'mainnet'
  const q = input.trim().toLowerCase()
  const options: Option[] = []
  const hash = q.match(/\b0x[a-f\d]{64}\b/)?.[0]
  const addr = q.match(/\b0x[a-f\d]{40}\b/)?.[0]
  const height = q.replaceAll(',', '').match(/^(?:.*\bblock\s*)?#?(\d{1,10})\??$/)?.[1]
  if (hash) {
    options.push(
      { label: 'Transaction', detail: short(hash), path: '/tx/' + hash, icon: Activity },
      { label: 'Block', detail: short(hash), path: '/block/' + hash, icon: Box },
    )
    if (q.includes('block')) options.reverse()
  } else if (addr) {
    const token = !devnet ? catalog.find((t) => t.address === addr) : undefined
    options.push(
      { label: 'Address', detail: short(addr), path: '/address/' + addr, icon: Wallet },
      {
        token,
        label: token?.symbol || 'Token contract',
        detail: token?.name || short(addr),
        path: '/token/' + addr,
        icon: Coins,
      },
    )
    if (token || q.includes('token')) options.reverse()
    if (q.includes('balance'))
      options.unshift({
        label: 'ETH balance',
        detail: short(addr),
        path: '/address/' + addr,
        icon: Wallet,
        answer: async () => units(await rpc('eth_getBalance', [addr, 'latest'], network), 18, 10) + ' ETH',
      })
  } else if (height) {
    options.push({
      label: 'Block',
      detail: Number(height).toLocaleString(),
      path: '/block/' + height,
      icon: Box,
    })
  } else {
    if (/\bgas\b/.test(q))
      options.push({
        label: 'Current gas price',
        detail: devnet ? networks[network] : 'Ethereum',
        path: '/blocks',
        icon: Box,
        answer: async () => units(await rpc('eth_gasPrice', [], network), 9, 5) + ' Gwei',
      })
    if (/\bblocks?\b/.test(q))
      options.push({
        label: 'Latest block',
        detail: devnet ? networks[network] : 'Mainnet',
        path: '/blocks',
        icon: Box,
        answer: async () => '#' + Number(await rpc('eth_blockNumber', [], network)).toLocaleString(),
      })
    if (/\b(tvl|locked)\b/.test(q))
      options.push({
        label: 'Total value locked',
        detail: 'Ethereum',
        path: '/protocols',
        icon: ChartLine,
        answer: async () => dollars((await snapshot('markets-all')).tvl),
      })
    if (/\b(eth|ether|ethereum)\b/.test(q) && !options.length)
      options.push({
        label: 'ETH price',
        detail: 'Ethereum',
        path: '/protocols',
        icon: ChartLine,
        answer: async () => dollars((await snapshot('tokens')).eth),
      })
    if (/\b(docs?|documentation)\b/.test(q))
      options.push({ label: 'Docs', detail: 'Ethereum developer guides', icon: BookText, path: docsUrl })
    if (/transactions?|activity/.test(q))
      options.push({ label: 'Activity', detail: 'Latest transactions', icon: Activity, path: '/activity' })
    if (/markets?|pools?|protocols?|bridges?/.test(q))
      options.push({ label: 'Protocols', detail: 'Ethereum DeFi', icon: ChartLine, path: '/protocols' })
    if (/tokens?/.test(q))
      options.push({ label: 'Tokens', detail: 'Ethereum tokens', icon: Coins, path: '/tokens' })
    const matches = catalog.filter((t) =>
      [t.name, t.symbol].some((v) => v.toLowerCase().includes(q) || q.split(/\W+/).includes(v.toLowerCase())),
    )
    for (const t of matches) {
      const ask = /price|worth|cost|how much/.test(q)
      options.push({
        token: t,
        label: t.symbol + (ask ? ' price' : ''),
        detail: t.name,
        path: '/token/' + t.address,
        icon: Coins,
        answer: ask
          ? async () => dollars((await snapshot('tokens')).rows.find((r) => r.address === t.address)?.price)
          : undefined,
      })
    }
  }
  if (!devnet) return options.slice(0, 5)
  return options.filter(item => !item.path.startsWith('/token/')).slice(0, 5).map(item =>
    /^\/(activity|blocks|block|tx|address)(\/|$)/.test(item.path)
      ? { ...item, path: onChain(item.path, network) }
      : item,
  )
}
function dollars(n: number | null | undefined) {
  return n == null
    ? 'No quote available'
    : n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n < 1 ? 10 : 4 })
}

export default function Search({ footer = false }: { footer?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const { preview, toast } = usePreviewToast()
  const [query, change] = useState('')
  const [open, show] = useState(false)
  const [active, select] = useState(0)
  const [response, answer] = useState('')
  const version = useRef(0)
  const network = useChain()
  const options = suggestions(query, network)
  const selected = options[active]
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        const target = ref.current
        target?.focus()
        target?.select()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => {
      window.removeEventListener('keydown', shortcut)
    }
  }, [])
  // A software keyboard can shrink the visual viewport without changing CSS viewport units.
  useEffect(() => {
    const viewport = window.visualViewport
    const form = ref.current?.form
    if (!open || !form || !viewport) return
    const fit = () => {
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
      form.style.setProperty('--keyboard-inset', inset + 'px')
      form.style.setProperty('--available', Math.max(96, viewport.height - 100) + 'px')
    }
    fit()
    viewport.addEventListener('resize', fit)
    viewport.addEventListener('scroll', fit)
    return () => {
      viewport.removeEventListener('resize', fit)
      viewport.removeEventListener('scroll', fit)
      form.style.removeProperty('--keyboard-inset')
      form.style.removeProperty('--available')
    }
  }, [open])
  async function go(item: Option) {
    if (item.answer && !response) {
      const request = ++version.current
      answer('Checking…')
      try {
        const data = await item.answer()
        if (request === version.current) answer(data)
      } catch {
        if (request === version.current) answer('Unavailable right now')
      }
      return
    }
    change('')
    show(false)
    select(0)
    answer('')
    ref.current?.blur()
    if (item.path === docsUrl) window.location.assign(docsUrl)
    else navigate(item.path)
  }
  function reset() {
    version.current++
    answer('')
  }
  const [compact, setCompact] = useState(() => matchMedia('(max-width: 620px)').matches)
  useEffect(() => {
    const size = matchMedia('(max-width: 620px)')
    const sync = () => setCompact(size.matches)
    size.addEventListener('change', sync)
    return () => size.removeEventListener('change', sync)
  }, [])
  const form = (
    <form
      className={'search-box' + (footer ? ' footer-box' : '')}
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        preview()
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          show(false)
          reset()
        }
      }}
    >
      <input
        aria-label={footer ? 'Search or ask' : 'Search Ethereum'}
        value={query}
        ref={ref}
        autoComplete="off"
        spellCheck="false"
        placeholder={
          network !== 'mainnet' ? 'Search ' + networks[network] + '…' : footer || compact
            ? 'Search or ask...'
            : 'Search address, transaction, block, or token, or ask a question'
        }
        onFocus={() => show(true)}
        onChange={(e) => {
          change(e.target.value)
          show(true)
          select(0)
          reset()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.currentTarget.blur()
          }
          if (['ArrowDown', 'ArrowUp'].includes(e.key) && options.length) {
            e.preventDefault()
            reset()
            select((active + options.length + (e.key === 'ArrowDown' ? 1 : -1)) % options.length)
          }
        }}
      />
      {footer && !query && <kbd>⌘ K</kbd>}
      <button aria-label="Submit search" className="submit" onMouseDown={(e) => e.preventDefault()}>
        <ArrowUp size={18} />
      </button>
      {open && (
        <div className="suggestions" onMouseDown={(e) => e.preventDefault()}>
          {options.length === 0 && (
            <p>Try a block number, hash, address, token symbol, or “What’s the gas price?”</p>
          )}
          {response && selected ? (
            <div className="answer" aria-live="polite">
              <strong>
                {selected.label} · {response}
              </strong>
              <button type="button" onClick={() => go(selected)}>
                View details <CornerDownLeft size={15} />
              </button>
            </div>
          ) : (
            options.map((item, i) => (
              <button
                type="button"
                className={i === active ? 'chosen' : ''}
                key={item.path + item.label}
                onClick={() => {
                  select(i)
                  void go(item)
                }}
              >
                {item.token ? <TokenLogo token={item.token} /> : <item.icon size={17} />}
                {item.label}
                <span>{item.detail}</span>
                {i === active && <CornerDownLeft size={15} />}
              </button>
            ))
          )}
        </div>
      )}
    </form>
  )
  return (
    <>
      {form}
      {toast}
    </>
  )
}
