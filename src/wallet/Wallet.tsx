import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpRight, ArrowRightLeft, ChevronRight, Check, X, Plus } from 'lucide-react'
import { createPortal } from 'react-dom'
import { Copy } from '../shared'
import { openDialog } from '../openDialog'
import { reviewLabel, units, usd, type Asset, type FeeSource, type Transfer } from './wallet-data'
import type { useDemoWallet } from './useDemoWallet'
import { sampleApp } from './useAgentAccess'
import WalletChart from './WalletChart'
import ProtocolChat from './ProtocolChat'
import type { Protocol } from './WalletProtocols'
import WalletSettings from './WalletSettings'
import NetworkFees from './NetworkFees'
import Funding, { ChatFunding } from './Funding'
import WalletAction from './WalletAction'
import './wallet.css'
import AccessKeys from './AccessKeys'
import PrivateBalances from './PrivateBalances'
import Subaccounts from './Subaccounts'
import AccountOverview from './AccountOverview'
import { shortAccount } from './AccountMark'
import AccountImplementation from './AccountImplementation'
import { SimulationOverview } from './SimulationOverview'
import { SimulationAccess } from './SimulationAccess'
import Holdings from './Holdings'
import WalletActivity from './WalletActivity'
import StagedActivity from './StagedActivity'
import Receive from './Receive'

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

export default function Wallet({ demo, view, protocol, quickActions }: {
  demo: Demo
  view: string
  protocol?: Protocol
  quickActions: HTMLDivElement | null
}) {
  const [selected, select] = useState<Asset>()
  const [action, setAction] = useState<{ kind: Action; symbol?: string; network?: Asset['network'] }>()
  const [receiving, setReceiving] = useState<Pick<Asset, 'symbol' | 'network'>>()
  const [message, announce] = useState('')
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => announce(''), 3200)
    return () => clearTimeout(timer)
  }, [message])

  function confirm(tx: Transfer, payer?: FeeSource) {
    if (!demo.confirm(tx, payer)) return announce('Check the available balance and network fee.')
    if (demo.needsTwo({ ...tx, account: demo.accountId })) {
      setAction(undefined)
      return announce('Added to Activity → Proposed')
    }
    setAction(undefined)
    announce(labels[tx.kind] + ' ' + units(tx.amount) + ' ' + tx.symbol + (simulation ? ' in simulation' : ' in demo wallet'))
  }

  const value = (a: Asset) => a.price * a.amount
  const assets = [...demo.assets].sort((a, b) => value(b) - value(a))
  const { total, simulation } = demo
  const [hidden, hide] = useState(false)
  const accountAddress = demo.account.address
  const shortAddress = shortAccount(accountAddress)
  const identity = demo.accountId === 'personal' ? demo.account.name : shortAddress
  const title = view === 'home' ? identity
    : view === 'collectibles' ? 'Assets'
    : view === 'network-fees' ? 'Network fees'
    : view[0].toUpperCase() + view.slice(1)
  const [params, setParams] = useSearchParams()
  const personal = !simulation && demo.accountId === 'personal'
  const globalView = view === 'security' && !simulation
  const meridian = demo.scope === 'meridian'
  const all = demo.scope === 'all'
  const fundBase = view === 'assets' && params.get('fund') === 'base'
  const fundChat = view === 'home' && params.get('chat') === '1'
  useEffect(() => {
    if (!simulation && (fundBase || fundChat) && !personal) demo.selectAccount('personal')
  }, [fundBase, fundChat, personal, simulation])
  const staged = params.has('proposed') || params.has('staged') || (!params.has('history') && demo.staged.length > 0)
  const restoreExample = view === 'activity' && params.get('proposed') === 'demo'
  useEffect(() => {
    if (!restoreExample) return
    // Only the fixed demo request can be restored. Consume the link so a reload respects rejection.
    if (!demo.openAppProposal(sampleApp)) announce('The Ethereum CLI demo key is unavailable.')
    setParams({ proposed: '1' }, { replace: true })
  }, [restoreExample])
  const holdingsProps = {
    assets, total, hidden,
    toggle: () => hide(!hidden),
    inspect: select,
    start: (kind: 'Send' | 'Swap', symbol: string, network?: Asset['network']) => setAction({ kind, symbol, network }),
  }

  const dashboard = view === 'home' && !all && !simulation
  function startAction(kind: Action) {
    quickActions?.closest('dialog')?.close()
    setAction({ kind })
  }

  const controls = (
    <>
      <Copy key={accountAddress} value={accountAddress} label={shortAddress} />
      {!meridian && <>
        <button onClick={() => startAction('Send')}><ArrowUpRight />Send</button>
        <button onClick={() => startAction('Swap')}><ArrowRightLeft />Swap</button>
        {simulation
          ? <button className="wallet-add" onClick={() => startAction('Receive')}><Plus />Add test funds</button>
          : <button className="wallet-add" popoverTarget="wallet-funding"><Plus />Add funds</button>}
      </>}
    </>
  )
  const actions = quickActions ? null : (
    <div className="wallet-header-actions" role="group" aria-label="Account actions">{controls}</div>
  )

  return (
    <main id="explorer-content" className={view === 'protocols' ? undefined : 'portfolio'}>
      {quickActions && createPortal(controls, quickActions)}
      {view === 'protocols' ? <ProtocolChat protocol={protocol} demo={demo} actions={actions} /> : (
        <header className="wallet-overview">
          <div className="wallet-page-title">
            <h1 className={view === 'home' ? 'wallet-identity' : undefined}>{title}</h1>
            {dashboard && <AccountImplementation demo={demo} toolbar />}
          </div>
          {actions}
        </header>
      )}
      {simulation && view === 'activity' && <p className="simulation-note">Recent mainnet transfers for supported tokens. Simulated changes are labeled separately.</p>}
      {view === 'activity' && (
        <section className={'portfolio-panel activity-view' + (staged ? '' : ' portfolio-activity')} aria-label="Wallet activity">
          <div className="wallet-chart-options" role="group" aria-label="Activity views">
            <button aria-pressed={staged} aria-description={demo.staged.length + ' ' + (simulation ? 'simulated proposals' : reviewLabel(demo.staged.length))}
              onClick={() => setParams({ proposed: '1' }, { replace: true })}>
              Proposed
              {demo.staged.length > 0 && <span className="staged-count demo-glow" aria-hidden="true">{demo.staged.length}</span>}
            </button>
            <button aria-pressed={!staged} onClick={() => setParams({ history: '1' }, { replace: true })}>History</button>
          </div>
          {staged
            ? <StagedActivity demo={demo} announce={announce} />
            : <WalletActivity entries={demo.activity} changes={personal ? demo.access.changes : []} />}
        </section>
      )}
      {view === 'collectibles' && !simulation && (personal ? <Collectibles /> : <Subaccounts demo={demo} hidden={hidden} />)}
      {view === 'settings' && simulation && <SimulationOverview account={simulation} />}
      {view === 'settings' && !simulation && <WalletSettings showUnverified={demo.showUnverified} onChange={demo.setShowUnverified} />}
      {view === 'network-fees' && <NetworkFees demo={demo} />}
      {view === 'security' && simulation && <>
        <p className="simulation-note">Public token permissions for {simulation.name}. Private keys and signing policies aren’t available in simulation.</p>
        <SimulationAccess address={simulation.address} view="security" />
      </>}
      {globalView && <AccessKeys demo={demo} />}
      {view === 'assets' && (
        <>
          {!meridian && (
            <div className="portfolio-grid wallet-asset-grid">
              <Holdings {...holdingsProps} personal={personal} showUnverified={personal && demo.showUnverified} />
              {personal && <Collectibles compact />}
            </div>
          )}
          {personal && <PrivateBalances demo={demo} hidden={hidden} />}
          {simulation ? !hidden && <SimulationAccess address={simulation.address} view="assets" />
            : <Subaccounts demo={demo} hidden={hidden} toggle={meridian ? holdingsProps.toggle : undefined} />}
        </>
      )}
      {view === 'home' && (
        <>
          {demo.staged.length > 0 && <Link className="wallet-pending demo-glow" to="/terminal/activity?proposed=1">
            <span>{demo.staged.length}</span>
            {reviewLabel(demo.staged.length)}
            <ChevronRight size={16} />
          </Link>}
          {personal && <ChatFunding demo={demo} open={fundChat} />}
          {meridian ? <Subaccounts home demo={demo} hidden={hidden} toggle={holdingsProps.toggle} /> : <div className="portfolio-grid">
            {personal ? <AccountOverview demo={demo} hidden={hidden} toggle={holdingsProps.toggle} /> : <Holdings {...holdingsProps} home />}
            {simulation ? <SimulationOverview account={simulation} /> : <WalletChart entries={demo.activity} total={all ? demo.combinedTotal : personal ? demo.personalTotal : total} all={personal} hidden={hidden} />}
          </div>}
          {demo.activity.length > 0 && !hidden && <WalletActivity home entries={demo.activity} />}
        </>
      )}
      {!meridian && !simulation && <Funding quickActions={quickActions} demo={demo} openApplePay={fundBase && personal} home={view === 'home' && !total} receive={() => setReceiving({ symbol: 'ETH' })} confirm={confirm} />}
      {receiving && <Receive accountAddress={accountAddress} initialSymbol={receiving.symbol} initialNetwork={receiving.network} onClose={() => setReceiving(undefined)}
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
          if (kind === 'Receive' && !simulation) setReceiving(selected)
          else setAction({ kind, symbol: selected.symbol, network: selected.network })
          select(undefined)
        }} />
      </Detail>}
      {action && <WalletAction action={action.kind} demo={demo} initialNetwork={action.network} initialSymbol={action.symbol}
        onClose={() => setAction(undefined)} onConfirm={confirm} />}
      {message && <div role="status" className="portfolio-notice"><Check size={16} />{message}</div>}
    </main>
  )
}
