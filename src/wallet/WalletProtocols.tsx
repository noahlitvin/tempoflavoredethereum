import { useLayoutEffect, useRef, type ReactElement } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, ChevronRight, Ship, X } from 'lucide-react'
import { CowMark, EasMark, LlamaMark } from '../ServiceMarks'
import { protocolSkills } from './protocol-skills'
import { protocolSites } from './protocol-sites'
import './wallet-protocols.css'

export type Protocol = {
  name: string
  icon: string | ReactElement
  summary: string
}

export const groups: Record<string, Protocol[]> = {
  Swaps: [
    { name: 'CoW Swap', icon: <CowMark />, summary: 'Trade tokens through a batch auction.' },
    { name: 'LlamaSwap', icon: <LlamaMark />, summary: 'Compare swap quotes across aggregators.' },
  ],
  Lending: [
    { name: 'Aave', icon: 'aave', summary: 'Supply assets or borrow against collateral.' },
    { name: 'Morpho', icon: 'morpho', summary: 'Explore lending markets and vaults.' },
  ],
  Privacy: [
    { name: 'Privacy Pools', icon: 'privacy-pools', summary: 'Explore privacy with deposit screening.' },
    { name: 'Tornado Cash', icon: 'tornado-cash', summary: 'Learn how pooled deposits work.' },
  ],
  Derivatives: [
    { name: 'Meridian', icon: 'meridian', summary: 'Trade perps with high leverage limits and build event contract combos.' },
    { name: 'Derive', icon: 'derive', summary: 'Compare options across strike prices.' },
  ],
  'Collectibles & attestations': [
    { name: 'OpenSea', icon: <Ship />, summary: 'Browse digital art and NFT collections.' },
    { name: 'EAS', icon: <EasMark />, summary: 'Explore the Ethereum Attestation Service.' },
  ],
  Domains: [
    { name: 'ENS', icon: 'collections/ens.webp', summary: 'Manage Ethereum Name Service domains.' },
    { name: 'Gwei Name Service', icon: 'gwei', summary: 'Explore .gwei names.' },
  ],
}

export function protocolSlug(protocol: Protocol) {
  return protocol.name === 'CoW Swap' ? 'cowswap' : protocol.name.toLowerCase().replaceAll(' ', '-')
}

export function protocolBySlug(slug: string) {
  return Object.values(groups).flat().find(protocol => protocolSlug(protocol) === slug)
}

export function ProtocolIcon({ icon }: Pick<Protocol, 'icon'>) {
  if (typeof icon !== 'string') return <span className="wallet-protocol-mark">{icon}</span>
  const src = icon.includes('.') ? icon : icon + '.svg'
  return (
    <span className="wallet-protocol-mark">
      <img width="22" height="22" alt="" src={'/brand/' + src} />
    </span>
  )
}

type Props = {
  protocol?: Protocol
  ask: (question: string) => void
  launch: () => void
  widget?: () => void
  close?: () => void
}

export default function WalletProtocols({ protocol, ask, launch, widget, close }: Props) {
  const activeRow = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    activeRow.current?.scrollIntoView({ block: 'nearest' })
  }, [protocol])

  return (
    <div className="wallet-protocols">
      <header>
        <h2>Protocols</h2>
        {close && <button aria-label="Close protocols" onClick={close}><X size={19} /></button>}
      </header>
      <div className="wallet-protocol-directory">
        {Object.entries(groups).map(([label, protocols]) => (
          <section key={label}>
            <h2>{label}</h2>
            {protocols.map(item => {
              const selected = item.name === protocol?.name
              return (
                <div key={item.name} ref={selected ? activeRow : undefined} className="protocol-row">
                  <Link to={selected ? '/terminal/protocols' : '/terminal/protocols/' + protocolSlug(item)}
                    aria-expanded={selected}>
                    <ProtocolIcon icon={item.icon} />
                    {item.name}
                    <ChevronRight size={15} />
                  </Link>
                  {selected && (
                    <div className="protocol-details">
                      <p>{item.summary}</p>
                      {protocolSkills[item.name].examples.map(example => (
                        <button key={example.question} onClick={() => ask(example.question)}
                          data-tooltip={example.question}>
                          <ArrowRight size={14} />{example.label}
                        </button>
                      ))}
                      {widget && <button className="protocol-widget" onClick={widget}>Use the app<ArrowRight size={14} /></button>}
                      {protocolSites[item.name] && (
                        <button className="protocol-launch" onClick={launch} aria-haspopup="dialog">
                          Open {item.name}<ArrowUpRight size={14} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </section>
        ))}
      </div>
    </div>
  )
}
