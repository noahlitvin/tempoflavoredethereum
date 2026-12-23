import { useEffect, useRef, useState } from 'react'
import { Check, Search, X } from 'lucide-react'
import { ethereumL2s } from '../server/ethereum-l2s'
import type { NetworkGroups } from './ChainSelector'
import { chainIcon } from './chainIcons'
import './chain-dialog.css'

export function ChainMark({ name }: { name: string }) {
  const icon = chainIcon(name)
  return (
    <i className="chain-mark" aria-hidden="true" data-letter={name[0]}>
      {icon && <img src={icon} alt="" onError={event => { event.currentTarget.hidden = true }} />}
    </i>
  )
}

const aliases: Record<string, string> = {
  Ethereum: 'mainnet eth',
  'OP Mainnet': 'optimism',
  Arbitrum: 'arbitrum one',
  Manta: 'manta pacific',
}
const normalize = (text: string) => text.toLowerCase().replace(/[\s_-]/g, '')

type Props = {
  groups?: NetworkGroups
  tvls?: Record<string, number | null>
  selected?: string
  choose: (name: string) => void
  close: () => void
}

export const compactUSD = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumSignificantDigits: 3,
})

export function ChainDialog({ groups, tvls, selected, choose, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const terms = normalize(query)
  const chains = ['Ethereum', ...(groups?.all ?? ethereumL2s)]
    .filter(name => normalize(name).includes(terms) || normalize(aliases[name] ?? '').includes(terms))
  if (tvls) chains.sort((a, b) => (tvls[b] ?? -1) - (tvls[a] ?? -1) || a.localeCompare(b))

  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    search.current?.focus({ preventScroll: true })
    // Mobile keyboards can cover the layout viewport even when using dvh.
    const viewport = window.visualViewport
    if (!viewport) return
    function fit() {
      el.style.setProperty('--chain-height', viewport!.height + 'px')
      el.style.setProperty('--chain-top', viewport!.offsetTop + 'px')
    }
    fit()
    viewport.addEventListener('resize', fit)
    viewport.addEventListener('scroll', fit)
    return () => {
      viewport.removeEventListener('resize', fit)
      viewport.removeEventListener('scroll', fit)
    }
  }, [])

  return (
    <dialog className="chain-dialog" aria-labelledby="chain-title" ref={dialog}
      onClose={close} onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}
      onKeyDown={e => {
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Escape') {
          e.preventDefault()
          dialog.current?.close()
          return
        }
        const buttons = list.current?.querySelectorAll('button')
        if (!buttons?.length) return
        const index = Array.from(buttons).indexOf(e.target as HTMLButtonElement)
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          const next = index + (e.key === 'ArrowDown' ? 1 : -1)
          if (next < 0) search.current?.focus()
          else buttons[Math.min(next, buttons.length - 1)].focus()
        } else if (e.key === 'Enter' && e.target === search.current) {
          e.preventDefault()
          buttons[0].click()
        }
      }}>
      <div>
        <header>
          <h2 id="chain-title">Select a chain</h2>
          <button className="icon" aria-label="Close" onClick={() => dialog.current?.close()}><X size={18} /></button>
        </header>
        <label className="chain-search">
          <Search size={17} />
          <input ref={search} type="search" placeholder="Search chains" aria-label="Search chains"
            value={query} autoComplete="off" spellCheck={false}
            onChange={e => { setQuery(e.target.value); list.current?.scrollTo(0, 0) }} />
        </label>
        {tvls && <div className="chain-columns"><span>Chain</span><span>TVL</span></div>}
        <div className="chain-results" ref={list}>
          {chains.map(name => {
            const stage = groups && (['2', '1', '0'] as const).find(key => groups[key].includes(name))
            return (
              <button key={name} aria-label={name} aria-pressed={name === selected} onClick={() => { dialog.current?.close(); choose(name) }}>
                <ChainMark name={name} />
                <span>{name}{stage && <small>Stage {stage}</small>}</span>
                {name === selected && <Check size={15} />}
                {tvls && <span className="chain-value">{tvls[name] == null ? '—' : compactUSD.format(tvls[name])}</span>}
              </button>
            )
          })}
          {!chains.length && <p role="status">No matching chains</p>}
        </div>
      </div>
    </dialog>
  )
}
