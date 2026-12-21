import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, ChevronDown, Layers } from 'lucide-react'

const stages = [
  ['all', 'All L2s'],
  ['0', 'Stage 0 or higher'],
  ['1', 'Stage 1 or higher'],
  ['2', 'Stage 2'],
] as const
export type Stage = (typeof stages)[number][0]

export type NetworkGroups = Record<Stage, string[]>

const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumSignificantDigits: 3,
})

function networkTip(chains?: string[], tvls?: Record<string, number>) {
  if (!chains?.length) return { 'data-tooltip': chains ? 'No matching L2s' : 'Select networks' }
  const rows = chains
    .map((chain) => ({ chain, tvl: tvls?.[chain] }))
    .sort((a, b) => (b.tvl ?? -1) - (a.tvl ?? -1))
    .map(({ chain, tvl }) => [chain, tvl == null ? '—' : dollars.format(tvl)])
  return { 'data-tooltip': JSON.stringify(rows), 'data-network-list': true }
}

export function useChainScope() {
  const [params] = useSearchParams()
  if (params.get('scope') === 'mainnet') return null
  return stages.find(([key]) => key === params.get('stage'))?.[0] ?? 'all'
}

type ChainSelectorProps = { groups?: NetworkGroups; chainTvls?: Record<string, number> }

export function ChainSelector({ groups, chainTvls }: ChainSelectorProps) {
  const stage = useChainScope()
  const [, setParams] = useSearchParams()
  function choose(value: Stage | null) {
    setParams((params) => {
      const next = new URLSearchParams(params)
      if (value === null) {
        next.set('scope', 'mainnet')
        next.delete('stage')
      } else {
        next.set('scope', 'all')
        next.set('stage', value)
      }
      return next
    })
    close()
  }
  const network = stage ? 'Mainnet + L2s' : 'Mainnet'
  const qualifier = stage && stage !== 'all' ? 'Stage ' + stage + (stage === '2' ? '' : '+') : ''
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!open) return
    // On short screens the popover needs room above the fixed search field.
    function reveal() {
      if (matchMedia('(max-width: 1023px), (max-height: 700px)').matches)
        menu.current?.scrollIntoView({ block: 'nearest' })
    }
    reveal()
    window.addEventListener('resize', reveal)
    return () => window.removeEventListener('resize', reveal)
  }, [open])
  function close() {
    setOpen(false)
    trigger.current?.focus()
  }
  useEffect(() => {
    if (!open) return
    function outside(event: Event) {
      if (event.target instanceof Element && event.target.closest('#explorer-tooltip.networks')) return
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [open])
  return (
    <div
      className="stage-control"
      ref={root}
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') {
          e.preventDefault()
          close()
        }
      }}
    >
      <button
        className="btn"
        ref={trigger}
        type="button"
        {...networkTip(stage ? groups?.[stage] : undefined, chainTvls)}
        aria-label={[network, qualifier].filter(Boolean).join(' · ')}
        aria-controls="stage-options"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Layers className="network-icon" size={15} />
        <span className="network-label">{network}</span>
        {qualifier && <span className="stage-label">{qualifier}</span>}
        <span className="compact-network">{qualifier || (stage ? 'All L2s' : network)}</span>
        <ChevronDown size={14} />
      </button>
      <div ref={menu} id="stage-options" hidden={!open} role="group" aria-label="Networks">
        <button type="button" className="btn" aria-pressed={stage === null} onClick={() => choose(null)}>
          <Check size={14} />
          Mainnet only
        </button>
        <div className="stage-title">Mainnet + L2s</div>
        {stages.map(([key, label]) => (
          <button
            type="button"
            className="btn"
            key={key}
            aria-pressed={stage === key}
            {...networkTip(groups?.[key], chainTvls)}
            disabled={groups?.[key].length === 0}
            onClick={() => choose(key)}
          >
            <Check size={14} />
            {label}
            <span>{groups?.[key].length ?? '—'}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
