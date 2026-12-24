import { useLayoutEffect, useRef, type ReactElement } from 'react'
import { Link } from 'react-router-dom'
import { PanelsTopLeft, ArrowUpRight, ChevronRight, MessageCircle, X } from 'lucide-react'
import { CowMark, EasMark, LlamaMark } from '../ServiceMarks'
import { protocolSkills } from './protocol-skills'
import { protocolDescriptions } from '../protocol-descriptions'
import { protocolSites } from './protocol-sites'
import './wallet-protocols.css'

export type Protocol = {
  name: keyof typeof protocolDescriptions
  icon: string | ReactElement
}

export const groups: Record<string, Protocol[]> = {
  Swaps: [
    { name: 'CoW Swap', icon: <CowMark /> },
    { name: 'LlamaSwap', icon: <LlamaMark /> },
  ],
  Lending: [
    { name: 'Aave', icon: 'aave' },
    { name: 'Morpho', icon: 'morpho' },
  ],
  Derivatives: [
    { name: 'Meridian', icon: 'meridian' },
    { name: 'Derive', icon: 'derive' },
  ],
  'Collectibles & attestations': [
    { name: 'OpenSea', icon: 'opensea' },
    { name: 'EAS', icon: <EasMark /> },
  ],
  Domains: [
    { name: 'ENS', icon: 'collections/ens.webp' },
    { name: 'Gwei Name Service', icon: 'gwei' },
  ],
  Privacy: [
    { name: 'Tornado Cash', icon: 'tornado-cash' },
    { name: 'Privacy Pools', icon: 'privacy-pools' },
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
    const row = activeRow.current
    if (!row) return
    // Keep the actions in view as the panel opens near the bottom of the list.
    const observer = new ResizeObserver(() => row.scrollIntoView({ block: 'nearest' }))
    observer.observe(row)
    return () => observer.disconnect()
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
              const id = 'protocol-' + protocolSlug(item)
              return (
                <div key={item.name} ref={selected ? activeRow : undefined} className="protocol-row">
                  <Link to={selected ? '/terminal/protocols' : '/terminal/protocols/' + protocolSlug(item)}
                    aria-expanded={selected} aria-controls={id}>
                    <ProtocolIcon icon={item.icon} />
                    {item.name}
                    <ChevronRight size={15} />
                  </Link>
                  <div id={id} className="protocol-expansion" inert={!selected} aria-hidden={!selected}>
                    <div className="protocol-details">
                      <p>{protocolDescriptions[item.name]}</p>
                      <div className="protocol-suggestions">
                        {protocolSkills[item.name].examples.map(example => (
                          <button key={example.question} onClick={() => ask(example.question)}
                            data-tooltip={example.question}>
                            <MessageCircle size={14} />{example.label}
                          </button>
                        ))}
                      </div>
                      {protocolSites[item.name] && (
                        <div className="protocol-actions">
                          <button className="protocol-launch" onClick={launch} aria-haspopup="dialog">
                            Open app<ArrowUpRight size={14} />
                          </button>
                          {item.name === 'CoW Swap' && <button className="protocol-widget" onClick={widget} aria-haspopup="dialog">
                            <PanelsTopLeft size={14} />Widget
                          </button>}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </section>
        ))}
      </div>
    </div>
  )
}
