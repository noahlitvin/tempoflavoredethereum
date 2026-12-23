import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpRight, ArrowRightLeft, ChevronRight, Check, X, SendHorizontal, ArrowDown, ScanLine } from 'lucide-react'
import { Copy } from '../shared'
import { openDialog } from '../openDialog'
import { accountAddress, units, usd, type Asset, type Entry, type Transfer } from './wallet-data'
import type { useDemoWallet } from './useDemoWallet'
import WalletChart from './WalletChart'
import WalletAction from './WalletAction'
import './wallet.css'
import AccessKeys from './AccessKeys'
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

function timeLabel(time: number) {
  const minutes = Math.floor((Date.now() - time) / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return minutes + 'm ago'
  if (minutes < 1440) return Math.floor(minutes / 60) + 'h ago'
  return new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function activityText(tx: Entry) {
  if (tx.kind === 'Swap') return tx.symbol + ' → ' + tx.toSymbol
  if (tx.kind === 'Receive') return tx.from ? 'From ' + tx.from : 'Demo deposit'
  return 'To ' + (tx.recipient.startsWith('0x') ? shorten(tx.recipient) : tx.recipient)
}

function shorten(address: string) {
  return address.slice(0, 6) + '…' + address.slice(-4)
}

function ActivityList({ entries, compact }: { entries: Entry[]; compact?: boolean }) {
  const [filter, setFilter] = useState<Action | 'All'>('All')
  const [detail, setDetail] = useState<Entry>()
  const filtered = filter === 'All' ? entries : entries.filter(tx => tx.kind === filter)
  return (
    <section className="portfolio-activity">
      {compact ? (
        <header><h2>Recent activity</h2><Link to="/wallet/activity">View all <ChevronRight /></Link></header>
      ) : (
        <header>
          <h1>Activity</h1>
          <div className="tabs" role="group" aria-label="Activity type">
            {(['All', ...kinds] as const).map(k => (
              <button key={k} className={filter === k ? 'active' : ''} aria-pressed={filter === k}
                onClick={() => setFilter(k)}>{k === 'All' ? k : labels[k]}</button>
            ))}
          </div>
        </header>
      )}
      {(compact ? filtered.slice(0, 4) : filtered).map((tx, i) => {
        const Icon = actions[tx.kind]
        return (
          <button className="portfolio-entry" key={tx.time + '-' + i} onClick={() => setDetail(tx)}>
            <i><Icon size={16} /></i>
            <span>{labels[tx.kind]}<small>{activityText(tx)}</small></span>
            <span>
              <span className={tx.kind === 'Receive' ? 'positive' : ''}>
                {tx.kind === 'Receive' ? '+' : tx.kind === 'Send' ? '−' : ''}{units(tx.amount)} {tx.symbol}
              </span>
              <small>{timeLabel(tx.time)}</small>
            </span>
          </button>
        )
      })}
      {detail && (
        <Detail title={labels[detail.kind] + ' ' + detail.symbol} close={() => setDetail(undefined)}>
          <dl>
            <dt>Amount</dt><dd>{units(detail.amount)} {detail.symbol}</dd>
            {detail.kind === 'Swap' ? <><dt>Received</dt><dd>{units(detail.toAmount)} {detail.toSymbol}</dd></>
              : detail.kind === 'Send' ? <><dt>To</dt><dd>{detail.recipient}</dd></>
              : <><dt>From</dt><dd>{detail.from ?? 'Demo deposit'}</dd></>}
            <dt>Date</dt><dd>{new Date(detail.time).toLocaleString()}</dd>
            <dt>Status</dt><dd>Simulated</dd>
          </dl>
        </Detail>
      )}
    </section>
  )
}

function Collectibles({ compact }: { compact?: boolean }) {
  const [selected, select] = useState<string[]>()
  return (
    <section className="portfolio-art">
      {compact
        ? <header><h2>Collectibles</h2><Link to="/wallet/collectibles">View all <ChevronRight /></Link></header>
        : <header><h1>Collectibles</h1><small>Demo collection</small></header>}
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

export default function Wallet({ demo, view }: { demo: Demo; view?: string }) {
  const [selected, select] = useState<Asset>()
  const [action, setAction] = useState<{ kind: Action; symbol?: string }>()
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
  const total = assets.reduce((sum, asset) => sum + value(asset), 0)
  function deposit(symbol: string) {
    document.getElementById('wallet-funding')?.hidePopover()
    setAction({ kind: 'Receive', symbol })
  }

  return (
    <main id="explorer-content" className="portfolio">
      {view === 'activity' ? <ActivityList entries={demo.activity} />
        : view === 'collectibles' ? <Collectibles />
        : view === 'keys' ? <AccessKeys />
        : view === 'balances' ? (
          <div className="wallet-all-assets">
          <section className="portfolio-assets">
            <header><h1>Balances</h1></header>
            <ActionButtons start={kind => setAction({ kind })} />
            <div className="portfolio-columns">
              <span>Token</span><span>Price</span><span>24h</span><span>Balance</span><span>Value</span>
            </div>
            {assets.map(asset => (
              <button key={asset.symbol} className="portfolio-columns" onClick={() => select(asset)}>
                <span><img src={asset.icon} alt="" />
                  <span>{asset.name}<small>{asset.symbol}</small></span>
                </span>
                <span>{usd(asset.price)}</span>
                <Change value={asset.change} />
                <span>{units(asset.amount)}</span>
                <span>{usd(value(asset))}<small>{units(asset.amount)} {asset.symbol}</small></span>
              </button>
            ))}
          </section>
            <Collectibles compact />
          </div>
        ) : (
          <>
            <header className="wallet-overview">
              <h1 aria-label="Total balance">{usd(total)}</h1>
              <div className="wallet-address">
                <img src="/brand/eth.svg" width="14" height="21" alt="" />
                {shorten(accountAddress)} <Copy value={accountAddress} />
                <button aria-label="Receive" data-tooltip="Receive" onClick={() => deposit('ETH')}><ScanLine size={17} /></button>
              </div>
              <button className="wallet-add" popoverTarget="wallet-funding">Add funds</button>
              <div id="wallet-funding" popover="auto">
                {['USDC', 'ETH'].map(symbol => (
                  <button key={symbol} onClick={() => deposit(symbol)}>
                    <ArrowDown size={18} />
                    <span>Deposit {symbol}<small>Simulate receiving {symbol}</small></span>
                  </button>
                ))}
              </div>
            </header>
            <div className="portfolio-grid">
              <section className="portfolio-panel wallet-holdings">
                <header><h2>Balances</h2><Link to="/wallet/balances">View all</Link></header>
                {assets.map(asset => (
                  <div key={asset.symbol}>
                    <button onClick={() => select(asset)}>
                      <img src={asset.icon} alt="" />
                      {asset.name}
                      <span>{units(asset.amount)} {asset.symbol}</span>
                    </button>
                    <button aria-label={'Send ' + asset.symbol} data-tooltip={'Send ' + asset.symbol}
                      onClick={() => setAction({ kind: 'Send', symbol: asset.symbol })}><SendHorizontal size={15} /></button>
                  </div>
                ))}
              </section>
              <WalletChart entries={demo.activity} />
            </div>
            <AgentServices />
            <ActivityList entries={demo.activity} compact />
          </>
        )}
      {selected && <Detail title={selected.name} close={() => select(undefined)}>
        <dl>
          <dt>Balance</dt><dd>{units(selected.amount)} {selected.symbol}</dd>
          <dt>Value</dt><dd>{usd(value(selected))}</dd>
          <dt>Price</dt><dd>{usd(selected.price)}</dd>
          <dt>24h change</dt><dd><Change value={selected.change} /></dd>
        </dl>
        <ActionButtons start={kind => {
          setAction({ kind, symbol: selected.symbol })
          select(undefined)
        }} />
      </Detail>}
      {action && <WalletAction action={action.kind} assets={demo.assets} initialSymbol={action.symbol}
        onClose={() => setAction(undefined)} onConfirm={confirm} />}
      {message && <div role="status" className="portfolio-notice"><Check size={16} />{message}</div>}
    </main>
  )
}
