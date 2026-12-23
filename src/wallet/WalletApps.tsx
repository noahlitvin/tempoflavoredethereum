import { useEffect, useRef, useState, type ReactElement } from 'react'
import { ChartNoAxesCombined, ChevronRight, Box, FilePenLine, Globe, Search, Ship, X } from 'lucide-react'
import { CowMark, EasMark, LlamaMark } from '../ServiceMarks'
import { Copy } from '../shared'
import { openDialog } from '../openDialog'
import './wallet-apps.css'

type App = {
  name: string
  icon: string | ReactElement
  summary: string
  prompt: string
}

const groups: Record<string, App[]> = {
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
  'AI agents': [
    { name: 'OpenRouter', icon: 'models/openrouter', summary: 'Compare AI models through one provider.',
      prompt: 'Compare the cost of summarizing my activity with three OpenRouter models.' },
    { name: 'Venice', icon: 'models/venice', summary: 'Explore private AI inference.',
      prompt: 'List the models on Venice that support private inference.' },
    { name: 'Claude', icon: 'models/claude', summary: 'Review transactions with Anthropic’s Claude.',
      prompt: 'Explain what permissions this transaction would give the app.' },
    { name: 'Codex', icon: 'models/openai', summary: 'Check payment logic with Codex.',
      prompt: 'Review my agent’s daily limit and suggest tests for the payment flow.' },
    { name: 'Cursor', icon: <Box />, summary: 'Plan an integration in Cursor.',
      prompt: 'Outline a demo checkout that requests approval before any USDC payment.' },
    { name: 'DeepSeek', icon: 'models/deepseek', summary: 'Analyze spending patterns.',
      prompt: 'Group my last month of USDC payments by recipient.' },
    { name: 'Qwen', icon: 'models/qwen', summary: 'Prepare payment requests.',
      prompt: 'Draft a request for 20 USDC for a shared lunch.' },
    { name: 'GPT', icon: 'models/openai', summary: 'Summarize onchain activity with OpenAI.',
      prompt: 'Summarize my incoming and outgoing ETH transfers from the last week.' },
  ],
}

function AppIcon({ icon }: Pick<App, 'icon'>) {
  if (typeof icon !== 'string') return <span className="app-mark">{icon}</span>
  const src = icon.includes('.') ? icon : icon + '.svg'
  return (
    <span className="app-mark">
      <img width="22" height="22" alt="" src={'/brand/' + src} />
    </span>
  )
}

function AppPreview({ app, close }: { app: App; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => openDialog(ref.current), [])
  return (
    <dialog ref={ref} className="app-preview" aria-labelledby="app-name" onClose={close}
      onClick={event => { if (event.target === event.currentTarget) ref.current?.close() }}>
      <div>
        <header>
          <AppIcon icon={app.icon} />
          <h2 id="app-name">{app.name}</h2>
          <button type="button" className="icon" aria-label="Close" onClick={() => ref.current?.close()}><X /></button>
        </header>
        <p>{app.summary}</p>
        <small>Example prompt</small>
        <div className="app-prompt">{app.prompt}<Copy value={app.prompt} /></div>
        <small>Design preview · No connection to {app.name}</small>
      </div>
    </dialog>
  )
}

export default function WalletApps() {
  const [category, setCategory] = useState('All')
  const [query, setQuery] = useState('')
  const [selected, select] = useState<App>()
  const term = query.trim().toLowerCase()
  const visible = Object.entries(groups).flatMap(([label, apps]) => {
    if (category !== 'All' && category !== label) return []
    const matches = apps.filter(app => [label, app.name, app.summary].some(text => text.toLowerCase().includes(term)))
    return matches.length ? [{ label, matches }] : []
  })

  return (
    <div className="wallet-apps">
      <div className="app-tools">
        <div role="group" aria-label="App category">
          {['All', ...Object.keys(groups)].map(label => (
            <button key={label} type="button" aria-pressed={category === label} onClick={() => setCategory(label)}>
              {label}
            </button>
          ))}
        </div>
        <label>
          <Search size={16} />
          <input type="search" placeholder="Search apps" aria-label="Search apps"
            value={query} onChange={event => setQuery(event.target.value)} />
        </label>
      </div>
      <div className="app-directory">
        {visible.map(({ label, matches }) => (
          <section key={label} className="portfolio-panel">
            <h2>{label}</h2>
            <div>
              {matches.map(app => (
                <button type="button" aria-haspopup="dialog" key={app.name} onClick={() => select(app)}>
                  <AppIcon icon={app.icon} />
                  {app.name}
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>
          </section>
        ))}
        {!visible.length && (
          <div className="portfolio-panel app-empty" role="status">
            No matching apps
            <button type="button" onClick={() => { setCategory('All'); setQuery('') }}>Clear filters</button>
          </div>
        )}
      </div>
      {selected && <AppPreview app={selected} close={() => select(undefined)} />}
    </div>
  )
}
