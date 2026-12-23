import { useState, type ReactElement } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Globe, Search, Ship } from 'lucide-react'
import { CowMark, EasMark, LlamaMark } from '../ServiceMarks'
import './wallet-protocols.css'

export type Protocol = {
  name: string
  icon: string | ReactElement
  summary: string
}

const groups: Record<string, Protocol[]> = {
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
    { name: 'Meridian', icon: 'meridian', summary: 'Explore perpetuals and event contracts.' },
    { name: 'Derive', icon: 'derive', summary: 'Compare options across strike prices.' },
    { name: 'Variational', icon: 'variational', summary: 'Explore perpetual futures markets.' },
    { name: 'Lighter', icon: 'lighter', summary: 'Inspect a perpetual futures order book.' },
    { name: 'Trueo', icon: 'trueo', summary: 'Explore markets for future events.' },
  ],
  Collectibles: [
    { name: 'OpenSea', icon: <Ship />, summary: 'Browse digital art and NFT collections.' },
  ],
  Domains: [
    { name: 'ENS', icon: 'collections/ens.webp', summary: 'Manage Ethereum Name Service domains.' },
    { name: 'Gwei Name Service', icon: <Globe />, summary: 'Explore .gwei names.' },
    { name: 'Wei Name Service', icon: <Globe />, summary: 'Explore .wei names.' },
  ],
  Attestations: [
    { name: 'EAS', icon: <EasMark />, summary: 'Explore the Ethereum Attestation Service.' },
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

export default function WalletProtocols() {
  const [category, setCategory] = useState('All')
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const visible = Object.entries(groups).flatMap(([label, protocols]) => {
    if (category !== 'All' && category !== label) return []
    const matches = protocols.filter(protocol => [label, protocol.name, protocol.summary].some(text => text.toLowerCase().includes(term)))
    return matches.length ? [{ label, matches }] : []
  })

  return (
    <div className="wallet-protocols">
      <div className="wallet-protocol-tools">
        <div role="group" aria-label="Protocol category">
          {['All', ...Object.keys(groups)].map(label => (
            <button key={label} type="button" aria-pressed={category === label} onClick={() => setCategory(label)}>
              {label}
            </button>
          ))}
        </div>
        <label>
          <Search size={16} />
          <input type="search" placeholder="Search protocols" aria-label="Search protocols"
            value={query} onChange={event => setQuery(event.target.value)} />
        </label>
      </div>
      <div className="wallet-protocol-directory">
        {visible.map(({ label, matches }) => (
          <section key={label} className="portfolio-panel">
            <h2>{label}</h2>
            <div>
              {matches.map(protocol => (
                <Link key={protocol.name} to={'/terminal/protocols/' + protocolSlug(protocol)}>
                  <ProtocolIcon icon={protocol.icon} />
                  {protocol.name}
                  <ChevronRight size={15} />
                </Link>
              ))}
            </div>
          </section>
        ))}
        {!visible.length && (
          <div className="portfolio-panel wallet-protocol-empty" role="status">
            No matching protocols
            <button type="button" onClick={() => { setCategory('All'); setQuery('') }}>Clear filters</button>
          </div>
        )}
      </div>
    </div>
  )
}
