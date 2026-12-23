import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpRight, ArrowRightLeft, ChevronRight, Check, X, Plus } from 'lucide-react'
import { Copy } from '../shared'
import { openDialog } from '../openDialog'
import { accountAddress, units, usd, type Asset, type Transfer } from './wallet-data'
import type { useDemoWallet } from './useDemoWallet'
import WalletChart from './WalletChart'
import WalletSettings from './WalletSettings'
import WalletProtocols from './WalletProtocols'
import Funding from './Funding'
import WalletAction from './WalletAction'
import './wallet.css'
import AccessKeys from './AccessKeys'
import ConnectApp from './ConnectApp'
import { agents } from './useAgentAccess'
import Subaccounts from './Subaccounts'
import Holdings from './Holdings'
import WalletActivity from './WalletActivity'
import StagedActivity from './StagedActivity'
import Receive from './Receive'
import AgentServices from './AgentServices'

type Demo = ReturnType<typeof useDemoWallet>
type Action = Transfer['kind']
const actions = { Send: ArrowUpRight, Receive: ArrowDownLeft, Swap: ArrowRightLeft }
const kinds = Object.keys(actions) as Action[]
const labels = { Send: 'Sent', Receive: 'Received', Swap: 'Swapped' }
const art = [
  ['chromie-squiggle-by-snowfro', 'Chromie Squiggle'],
  ['cryptopunks', 'CryptoPunks'],
  ['azuki', 'Azuki'],
  ['pudgypenguins', 'Pudgy Penguins'],
  ['doodles-official', 'Doodles'],
  ['cool-cats-nft', 'Cool Cats'],
  ['milady', 'Milady Maker'],
  ['boredapeyachtclub', 'Bored Ape Yacht Club'],
]

function ActionButtons({ start }: { start: (kind: Action) => void }) {
  return (
    <div className="portfolio-actions">
      {kinds.map(kind => {
        const Icon = actions[kind]
        return <button key={kind} onClick={() => start(kind)}><Icon size={17} />{kind}</button>
      })}
    </div>
  )
}

function Detail({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => openDialog(ref.current), [])
  return (
    <dialog className="portfolio-detail" aria-label={title} ref={ref} onClose={close}
      onClick={e => { if (e.target === e.currentTarget) ref.current?.close() }}>
      <div>
        <header><h2>{title}</h2><button className="icon" aria-label="Close" onClick={close}><X /></button></header>
        {children}
      </div>
    </dialog>
  )
}

function shorten(address: string) {
  return address.slice(0, 6) + '…' + address.slice(-4)
}

function Collectibles({ compact }: { compact?: boolean }) {
  const [selected, select] = useState<string[]>()
  return (
    <section className="portfolio-art portfolio-panel">
      {compact
        ? <header><h2>Collectibles</h2><Link to="/terminal/assets/collectibles">View all <ChevronRight /></Link></header>
        : <header><h2>Collectibles</h2><small>Demo collection</small></header>}
      <div>
        {art.slice(0, compact ? 4 : art.length).map(([slug, name]) => (
          <button key={slug} onClick={() => select([slug, name])}>
            <img alt={compact ? name : ''} src={'/brand/collections/' + slug + '.webp'} />
            {!compact && name}
          </button>
        ))}
      </div>
      {selected && <Detail title={selected[1]} close={() => select(undefined)}>
        <img alt={selected[1]} src={'/brand/collections/' + selected[0] + '.webp'} />
      </Detail>}
    </section>
  )
}

function Change({ value }: { value: number }) {
  return <span className={value < 0 ? 'negative' : value > 0 ? 'positive' : ''}>
    {value > 0 && '+'}{value.toFixed(2)}%
  </span>
}

export default function Wallet({ demo, view }: { demo: Demo; view: string }) {
  const [selected, select] = useState<Asset>()
  const [action, setAction] = useState<{ kind: Action; symbol?: string; network?: Asset['network'] }>()
  const [receiving, setReceiving] = useState<Pick<Asset, 'symbol' | 'network'>>()
  const [message, announce] = useState('')
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => announce(''), 3200)
    return () => clearTimeout(timer)
  }, [message])

  function confirm(tx: Transfer) {
    demo.confirm(tx)
    setAction(undefined)
    announce(labels[tx.kind] + ' ' + units(tx.amount) + ' ' + tx.symbol + ' in demo wallet')
  }

  const value = (a: Asset) => a.price * a.amount
  const assets = [...demo.assets].sort((a, b) => value(b) - value(a))
  const { total } = demo
  const [hidden, hide] = useState(false)
  const title = view === 'collectibles' ? 'Assets' : view[0].toUpperCase() + view.slice(1)
  const [params, setParams] = useSearchParams()
  const available = agents.filter(agent => !demo.access.active.has(agent.name))
  const history = params.has('history')
  const staged = params.has('proposed') || params.has('staged')
  const firstApp = !demo.access.active.size && !history
  const connecting = available.length > 0 && params.has('connect') && !firstApp
  const showActive = () => setParams({}, { replace: true })
  const setConnecting = (open: boolean) => {
    const next = new URLSearchParams(params)
    if (open) next.set('connect', '1')
    else next.delete('connect')
    setParams(next, { replace: true })
  }
  const holdingsProps = {
    assets, total, hidden,
    toggle: () => hide(!hidden),
    inspect: select,
    start: (kind: 'Send' | 'Swap', symbol: string, network?: Asset['network']) => setAction({ kind, symbol, network }),
  }

  return (
    <main id="explorer-content" className="portfolio">
      <header className="wallet-overview">
        <div className="wallet-page-title">
          <h1>{title}</h1>
          {view === 'keys' && !firstApp && available.length > 0 && (
            <button className="wallet-primary" aria-haspopup="dialog" onClick={() => setConnecting(true)}>
              <Plus />New key
            </button>
          )}
        </div>
        <Copy value={accountAddress} label={shorten(accountAddress)} />
        <button onClick={() => setAction({ kind: 'Send' })}><ArrowUpRight />Send</button>
        <button onClick={() => setAction({ kind: 'Swap' })}><ArrowRightLeft />Swap</button>
        <button className={view === 'keys' ? 'wallet-add' : 'wallet-add wallet-primary'} popoverTarget="wallet-funding"><Plus />Add funds</button>
      </header>
      {view === 'activity' && (
        <>
          <div className="wallet-app-tabs" role="group" aria-label="Activity views">
            <button aria-pressed={!staged} onClick={() => setParams({}, { replace: true })}>History</button>
            <button aria-pressed={staged} aria-description={demo.staged.length + ' awaiting signature'}
              onClick={() => setParams({ proposed: '1' }, { replace: true })}>
              Proposed
              {demo.staged.length > 0 && <span className="staged-count" aria-hidden="true">{demo.staged.length}</span>}
            </button>
          </div>
          {staged
            ? <StagedActivity demo={demo} announce={announce} />
            : <WalletActivity entries={demo.activity} changes={demo.access.changes} />}
        </>
      )}
      {view === 'collectibles' && <Collectibles />}
      {view === 'settings' && <WalletSettings showUnverified={demo.showUnverified} onChange={demo.setShowUnverified} />}
      {view === 'protocols' && <WalletProtocols />}
      {view === 'keys' && (
        <>
          <div className="wallet-app-tabs" role="group" aria-label="App connections">
            <button aria-pressed={!history} onClick={showActive}>Active</button>
            <button aria-pressed={history} onClick={() => setParams({ history: '1' }, { replace: true })}>History</button>
          </div>
          {firstApp ? (
            <>
              <ConnectApp available={available} />
              <AgentServices />
            </>
          ) : <AccessKeys history={history} access={demo.access} demo={demo} />}
          {connecting && <ConnectApp available={available} cancel={() => setConnecting(false)} />}
        </>
      )}
      {view === 'assets' && (
        <>
          <Holdings {...holdingsProps} showUnverified={demo.showUnverified} />
          <Subaccounts hidden={hidden} />
          <Collectibles compact />
        </>
      )}
      {view === 'home' && (
        <>
          <div className="portfolio-grid">
            <Holdings {...holdingsProps} home />
            <WalletChart entries={demo.activity} total={total} hidden={hidden} />
          </div>
          {total > 0 && !hidden && <WalletActivity home entries={demo.activity} />}
        </>
      )}
      <Funding home={view === 'home' && !total} receive={() => setReceiving({ symbol: 'ETH' })} confirm={confirm} />
      {receiving && <Receive initialSymbol={receiving.symbol} initialNetwork={receiving.network} onClose={() => setReceiving(undefined)}
        onSimulate={(symbol, network) => {
          setReceiving(undefined)
          setAction({ kind: 'Receive', symbol, network })
        }} />}
      {selected && <Detail title={selected.name} close={() => select(undefined)}>
        <dl>
          <dt>Balance</dt><dd>{units(selected.amount)} {selected.symbol}</dd>
          <dt>Network</dt><dd>{selected.network ?? 'Ethereum Mainnet'}</dd>
          <dt>Value</dt><dd>{usd(value(selected))}</dd>
          <dt>Price</dt><dd>{usd(selected.price)}</dd>
          <dt>24h change</dt><dd><Change value={selected.change} /></dd>
        </dl>
        <ActionButtons start={kind => {
          if (kind === 'Receive') setReceiving(selected)
          else setAction({ kind, symbol: selected.symbol, network: selected.network })
          select(undefined)
        }} />
      </Detail>}
      {action && <WalletAction action={action.kind} assets={demo.assets.filter(a => a.network === action.network)} initialSymbol={action.symbol}
        onClose={() => setAction(undefined)} onConfirm={confirm} />}
      {message && <div role="status" className="portfolio-notice"><Check size={16} />{message}</div>}
    </main>
  )
}
