import type { ReactElement } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Globe, Ship } from 'lucide-react'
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
  ],
  'Collectibles & attestations': [
    { name: 'OpenSea', icon: <Ship />, summary: 'Browse digital art and NFT collections.' },
    { name: 'EAS', icon: <EasMark />, summary: 'Explore the Ethereum Attestation Service.' },
  ],
  Domains: [
    { name: 'ENS', icon: 'collections/ens.webp', summary: 'Manage Ethereum Name Service domains.' },
    { name: 'Gwei Name Service', icon: <Globe />, summary: 'Explore .gwei names.' },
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
  return (
    <div className="wallet-protocols">
      <div className="wallet-protocol-directory">
        {Object.entries(groups).map(([label, protocols]) => (
          <section key={label} className="portfolio-panel">
            <h2>{label}</h2>
            <div>
              {protocols.map(protocol => (
                <Link key={protocol.name} to={'/terminal/protocols/' + protocolSlug(protocol)}>
                  <ProtocolIcon icon={protocol.icon} />
                  {protocol.name}
                  <ChevronRight size={15} />
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
