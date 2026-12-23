import { useEffect, useRef, useState, type ReactElement } from 'react'
import { ChartNoAxesCombined, ChevronRight, FilePenLine, Globe, Search, Ship, X } from 'lucide-react'
import { CowMark, EasMark, LlamaMark } from '../ServiceMarks'
import { Copy } from '../shared'
import { openDialog } from '../openDialog'
import './wallet-protocols.css'

type Protocol = {
  name: string
  icon: string | ReactElement
  summary: string
  prompt: string
}

const groups: Record<string, Protocol[]> = {
  Swaps: [
    { name: 'CoW Swap', icon: <CowMark />, summary: 'Trade tokens through a batch auction.',
      prompt: 'Compare the cost of swapping 500 USDC for ETH on CoW Swap with a direct swap.' },
    { name: 'LlamaSwap', icon: <LlamaMark />, summary: 'Compare swap quotes across aggregators.',
      prompt: 'Find the best quote for 500 USDC to ETH after gas fees on LlamaSwap.' },
  ],
  Lending: [
    { name: 'Aave', icon: 'aave', summary: 'Supply assets or borrow against collateral.',
      prompt: 'Estimate one year of interest on a 1,000 USDC deposit in Aave.' },
    { name: 'Morpho', icon: 'morpho', summary: 'Explore lending markets and vaults.',
      prompt: 'Compare the fees and collateral in three USDC vaults on Morpho.' },
    { name: 'Gauntlet', icon: <ChartNoAxesCombined />, summary: 'Review lending vault allocations.',
      prompt: 'Show how Gauntlet allocates deposits in its USDC Prime vault on Morpho.' },
  ],
  Privacy: [
    { name: 'Privacy Pools', icon: 'privacy-pools', summary: 'Explore privacy with deposit screening.',
      prompt: 'Explain how Privacy Pools screens deposits and what a withdrawal reveals.' },
    { name: 'Tornado Cash', icon: 'tornado-cash', summary: 'Learn how pooled deposits work.',
      prompt: 'Explain which transaction details remain public when using Tornado Cash.' },
  ],
  Derivatives: [
    { name: 'Variational', icon: 'variational', summary: 'Explore perpetual futures markets.',
      prompt: 'Show the funding rate and open interest for ETH perpetuals on Variational.' },
    { name: 'Lighter', icon: 'lighter', summary: 'Inspect a perpetual futures order book.',
      prompt: 'Summarize the spread and available depth for ETH perpetuals on Lighter.' },
    { name: 'Meridian', icon: 'meridian', summary: 'Explore perpetuals and event contracts.',
      prompt: 'Compare a leveraged position with an event contract on Meridian.' },
    { name: 'Trueo', icon: 'trueo', summary: 'Explore markets for future events.',
      prompt: 'List upcoming event markets on Trueo and their settlement rules.' },
    { name: 'Derive', icon: 'derive', summary: 'Compare options across strike prices.',
      prompt: 'Show how the payout of a Derive option changes with the price of ETH.' },
  ],
  Collectibles: [
    { name: 'OpenSea', icon: <Ship />, summary: 'Browse digital art and NFT collections.',
      prompt: 'Find the latest sales in the CryptoPunks collection on OpenSea.' },
    { name: 'ENS', icon: 'collections/ens.webp', summary: 'Manage Ethereum Name Service domains.',
      prompt: 'Check the expiration date for atlas.eth and estimate the renewal cost.' },
    { name: 'Gwei Name Service', icon: <Globe />, summary: 'Explore .gwei names.',
      prompt: 'Check whether tempoflavoredethereum.gwei is available.' },
    { name: 'Wei Name Service', icon: <Globe />, summary: 'Explore .wei names.',
      prompt: 'Check whether tempoflavoredethereum.wei is available.' },
    { name: 'EAS', icon: <EasMark />, summary: 'Explore the Ethereum Attestation Service.',
      prompt: 'Find an EAS schema for attesting to attendance at an event.' },
    { name: 'Calldata', icon: <FilePenLine />, summary: 'Preview a message stored on Ethereum.',
      prompt: 'Show how “Hello Ethereum” would appear in transaction calldata.' },
  ],
}

function ProtocolIcon({ icon }: Pick<Protocol, 'icon'>) {
  if (typeof icon !== 'string') return <span className="wallet-protocol-mark">{icon}</span>
  const src = icon.includes('.') ? icon : icon + '.svg'
  return (
    <span className="wallet-protocol-mark">
      <img width="22" height="22" alt="" src={'/brand/' + src} />
    </span>
  )
}

function ProtocolPreview({ protocol, close }: { protocol: Protocol; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => openDialog(ref.current), [])
  return (
    <dialog ref={ref} className="wallet-protocol-preview" aria-labelledby="wallet-protocol-name" onClose={close}
      onClick={event => { if (event.target === event.currentTarget) ref.current?.close() }}>
      <div>
        <header>
          <ProtocolIcon icon={protocol.icon} />
          <h2 id="wallet-protocol-name">{protocol.name}</h2>
          <button type="button" className="icon" aria-label="Close" onClick={() => ref.current?.close()}><X /></button>
        </header>
        <p>{protocol.summary}</p>
        <small>Example prompt</small>
        <div className="wallet-protocol-prompt">{protocol.prompt}<Copy value={protocol.prompt} /></div>
        <small>Design preview · No connection to {protocol.name}</small>
      </div>
    </dialog>
  )
}

export default function WalletProtocols() {
  const [category, setCategory] = useState('All')
  const [query, setQuery] = useState('')
  const [selected, select] = useState<Protocol>()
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
                <button type="button" aria-haspopup="dialog" key={protocol.name} onClick={() => select(protocol)}>
                  <ProtocolIcon icon={protocol.icon} />
                  {protocol.name}
                  <ChevronRight size={15} />
                </button>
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
      {selected && <ProtocolPreview protocol={selected} close={() => select(undefined)} />}
    </div>
  )
}
