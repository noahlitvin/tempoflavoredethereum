import Draft from './Draft'
import { owner, accountInfo, feeLabel } from './accounts'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDownLeft, ArrowRightLeft, ArrowUpRight, Bot, Check, ChevronDown, ChevronUp,
  ReceiptText, ShieldCheck, ShieldOff, SlidersHorizontal, Upload, X, type LucideIcon,
} from 'lucide-react'
import { exportPage } from '../csv'
import { openDialog } from '../openDialog'
import { Copy } from '../shared'
import TokenIcon from './TokenIcon'
import { groups, ProtocolIcon } from './WalletProtocols'
import { tokens, units, type Entry } from './wallet-data'
import { appKey, sampleApp, type AgentAccess } from './useAgentAccess'
import './wallet-activity.css'

const labels = { All: 'All', Send: 'Sent', Receive: 'Received', Swap: 'Swapped', Operation: 'Operations', App: 'Keys' }
const icons = { Send: ArrowUpRight, Receive: ArrowDownLeft, Swap: ArrowRightLeft }
const protocols = Object.values(groups).flat()

type Filter = keyof typeof labels
type Changes = AgentAccess['changes']
type AppEvent = {
  kind: 'App'
  name: string
  key: string
  time: number
  description: string
  children?: AppEvent[]
}
type Activity = Entry | AppEvent

const appLabels = { Connected: 'Authorized app', Revoked: 'Revoked app', 'Limit changed': 'Changed app limit' }

export function ActivityIcon({ tx, fallback: Icon }: { tx: Entry; fallback: LucideIcon }) {
  const app = tx.kind === 'Swap' || (tx.kind === 'Send' && tx.operation) ? tx.app : undefined
  const protocol = app && protocols.find(item => item.name === app)
  return <i>{protocol ? <ProtocolIcon icon={protocol.icon} /> : <Icon />}</i>
}

function appActivity(changes: Changes): AppEvent[] {
  const events: AppEvent[] = []
  const keys = new Map<string, string>()
  for (const { time, name, action } of changes) {
    if (action === 'Connected') keys.set(name, appKey(name, time))
    const key = keys.get(name)
    if (!key) continue
    const event: AppEvent = { kind: 'App', name, time, key, description: appLabels[action] }
    events.push(event)
    if (name === sampleApp && action === 'Connected') {
      const funded = time + 4 * 60_000
      events.push({
        ...event, time: funded, description: '2 activities',
        children: [
          { ...event, time: funded, description: 'Channel funded' },
          { ...event, description: 'Channel opened' },
        ],
      })
    }
  }
  return events
}

export function timeLabel(time: number) {
  const minutes = Math.floor((Date.now() - time) / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return minutes + ' min ago'
  if (minutes < 1440) return Math.floor(minutes / 60) + 'h ago'
  return new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function party(tx: Entry) {
  if (tx.kind === 'Swap') return ''
  return tx.kind === 'Send' ? tx.recipient : tx.from ?? 'Demo deposit'
}

function networkFee(tx: Entry) {
  if (!tx.fee) return ''
  const { payer } = tx.fee
  const label = feeLabel(tx.fee)
  return payer === 'sponsor' || payer === 'solver' || payer === owner(tx) ? label : label + ' · Covered by ' + accountInfo[payer].name
}

export function feeOnly(tx: Entry) {
  return !!tx.operation && tx.amount === 0
}

function exportActivity(rows: Activity[]) {
  const events = rows.flatMap<Activity>(row => row.kind === 'App' && row.children ? row.children : [row])
  exportPage(events.map(tx => tx.kind === 'App' ? {
    'Time (UTC)': new Date(tx.time).toISOString(),
    Type: tx.description,
    'From/to': tx.key,
    App: tx.name,
    Status: 'Simulated',
  } : ({
    'Time (UTC)': new Date(tx.time).toISOString(),
    Type: tx.operation?.title ?? labels[tx.kind],
    'From/to': party(tx),
    Account: tx.simulatedName ?? accountInfo[owner(tx)].name,
    'Network fee': networkFee(tx),
    Network: tx.network ?? 'Ethereum Mainnet',
    App: tx.kind === 'Receive' ? '' : tx.app ?? '',
    Amount: feeOnly(tx) ? '' : tx.amount,
    Token: feeOnly(tx) ? '' : tx.symbol,
    'Swap output': tx.kind === 'Swap' ? tx.toAmount : '',
    'Output token': tx.kind === 'Swap' ? tx.toSymbol : '',
    Status: tx.onchain ? 'Onchain' : 'Simulated',
    ...(tx.operation && { Details: tx.operation.detail }),
  })), 'wallet-activity')
}

function ActivityDetail({ tx, close }: { tx: Entry; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => openDialog(dialog.current), [])
  const title = tx.operation?.title ?? labels[tx.kind] + ' ' + tx.symbol
  return (
    <dialog ref={dialog} className="portfolio-detail" aria-label={title} onClose={close}
      onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
      <div>
        <header>
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
        </header>
        {tx.operation && <p className="wallet-operation-detail">{tx.operation.detail}</p>}
        <dl>
          {tx.kind !== 'Receive' && tx.app && <><dt>Prepared by</dt><dd>{tx.app}</dd></>}
          {tx.privateApproval && <><dt>Authorization</dt><dd>Private proof <Draft topic="approval" /></dd></>}
          <dt>Account</dt><dd>{tx.simulatedName ?? accountInfo[owner(tx)].name}</dd>
          {tx.fee && <><dt>Network fee</dt><dd>{networkFee(tx)}</dd></>}
          <dt>Amount</dt><dd>{feeOnly(tx) ? 'No token transfer' : units(tx.amount) + ' ' + tx.symbol}</dd>
          <dt>Network</dt><dd>{tx.network ?? 'Ethereum Mainnet'}</dd>
          {tx.kind === 'Swap'
            ? <><dt>Received</dt><dd>{units(tx.toAmount)} {tx.toSymbol}</dd></>
            : <><dt>{tx.kind === 'Send' ? 'To' : 'From'}</dt><dd>{party(tx)}</dd></>}
          <dt>Date</dt><dd>{new Date(tx.time).toLocaleString()}</dd>
          <dt>Status</dt><dd>{tx.onchain ? 'Onchain' : 'Simulated'}</dd>
        </dl>
      </div>
    </dialog>
  )
}

function ActivityRow({ tx, open }: { tx: Entry; open: () => void }) {
  const icon = tokens.find(token => token.symbol === tx.symbol)?.icon
  const fromTo = party(tx)
  const address = /^0x[0-9a-f]{40}$/i.test(fromTo)
  const copyable = address || fromTo.includes('.')
  return (
    <tr className="portfolio-entry" onClick={open}>
      <td><time dateTime={new Date(tx.time).toISOString()}>{timeLabel(tx.time)}</time></td>
      <td>
        <button className="wallet-tx-description" aria-haspopup="dialog">
          <ActivityIcon tx={tx} fallback={icons[tx.kind]} />
          <span>
            {tx.simulatedName && !tx.onchain && 'Simulated · '}
            {tx.operation ? <>{tx.operation.title}<small>{tx.operation.detail}</small></>
              : <>{labels[tx.kind]} {tx.symbol}{tx.kind === 'Swap' && ' → ' + tx.toSymbol}</>}
          </span>
        </button>
      </td>
      <td>
        <div className="wallet-tx-party">
          <span>{address ? fromTo.slice(0, 6) + '…' + fromTo.slice(-4) : fromTo || '—'}</span>
          {copyable && <Copy value={fromTo} />}
        </div>
      </td>
      <td>
        {feeOnly(tx) ? <small>No token transfer</small> : <div className="wallet-tx-amount">
          {icon && <TokenIcon icon={icon} network={tx.network} size={20} />}
          <span>{units(tx.amount)} <span>{tx.symbol}</span></span>
        </div>}
      </td>
    </tr>
  )
}

function AppRow({ event, collapsed, toggle, ascending }: {
  event: AppEvent
  collapsed: boolean
  toggle: () => void
  ascending: boolean
}) {
  const shortKey = event.key.slice(0, 6) + '…' + event.key.slice(-4)
  const { children } = event
  const Icon = event.description === appLabels.Revoked ? ShieldOff : ShieldCheck
  if (!children) return (
    <tr className="wallet-app-event">
      <td><time dateTime={new Date(event.time).toISOString()}>{timeLabel(event.time)}</time></td>
      <td>
        <span className="wallet-tx-description" data-tooltip={event.name}>
          <i><Icon /></i>{event.description}
        </span>
      </td>
      <td><div className="wallet-tx-party"><span>{shortKey}</span><Copy value={event.key} /></div></td>
      <td>—</td>
    </tr>
  )
  return (
    <>
      <tr className="wallet-channel" onClick={toggle}>
        <td><time dateTime={new Date(event.time).toISOString()}>{timeLabel(event.time)}</time></td>
        <td>
          <button className="wallet-tx-description" aria-expanded={!collapsed}>
            <i><Bot /></i>{event.description}{collapsed ? <ChevronDown /> : <ChevronUp />}
          </button>
        </td>
        <td><div className="wallet-tx-party"><span>Key {shortKey}</span></div></td>
        <td>—</td>
      </tr>
      {!collapsed && (ascending ? children.toReversed() : children).map(child => (
        <tr key={child.description} className="wallet-channel-step">
          <td><time dateTime={new Date(child.time).toISOString()}>{timeLabel(child.time)}</time></td>
          <td>{child.description}</td>
          <td>—</td>
          <td>—</td>
        </tr>
      ))}
    </>
  )
}

export default function WalletActivity({ entries, home, changes = [] }: {
  entries: Entry[]
  home?: boolean
  changes?: Changes
}) {
  const [filter, choose] = useState<Filter>('All')
  const [ascending, sort] = useState(false)
  const [detail, inspect] = useState<Entry>()
  const id = useId()
  const popup = useRef<HTMLDivElement>(null)
  const [collapsed, collapse] = useState(false)
  const filtered = [...entries, ...appActivity(changes)]
    .filter(tx => filter === 'All' || (tx.kind !== 'App' && tx.operation ? 'Operation' : tx.kind) === filter)
    .sort((a, b) => ascending ? a.time - b.time : b.time - a.time)
  const rows = home ? filtered.slice(0, 5) : filtered

  const history = (
    <>
      <div className="wallet-activity-tools">
        {home && <h2><Link to="/terminal/activity">Activity</Link></h2>}
        <button popoverTarget={id} onClick={event => {
          const rect = event.currentTarget.getBoundingClientRect()
          if (popup.current) {
            popup.current.style.top = rect.bottom + 6 + 'px'
            popup.current.style.right = Math.min(window.innerWidth - rect.right, window.innerWidth - 172) + 'px'
          }
        }}>
          <SlidersHorizontal />{filter === 'All' ? 'Filter' : labels[filter]}
        </button>
        <div className="wallet-tx-filters" ref={popup} popover="auto" id={id} role="group" aria-label="Activity type">
          {(Object.keys(labels) as Filter[]).filter(kind => !home || kind !== 'App').map(kind => (
            <button key={kind} aria-pressed={kind === filter} onClick={() => {
              choose(kind)
              popup.current?.hidePopover()
            }}>
              {labels[kind]}{kind === filter && <Check />}
            </button>
          ))}
        </div>
        {rows.some(row => row.kind === 'App' && row.children) && (
          <button onClick={() => collapse(!collapsed)}>{collapsed ? 'Expand all' : 'Collapse all'}</button>
        )}
        <button disabled={!filtered.length} onClick={() => exportActivity(filtered)}><Upload />Export</button>
      </div>
      {rows.length ? (
        <table aria-label="Transactions">
          <thead>
            <tr>
              <th aria-sort={ascending ? 'ascending' : 'descending'}>
                <button onClick={() => sort(!ascending)}>Time {ascending ? <ChevronUp /> : <ChevronDown />}</button>
              </th>
              <th>Description</th>
              <th>From/to</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((tx, i) => tx.kind === 'App'
              ? <AppRow key={tx.time + '-' + i} event={tx} ascending={ascending}
                  collapsed={collapsed} toggle={() => collapse(!collapsed)} />
              : <ActivityRow key={tx.time + '-' + i} tx={tx} open={() => inspect(tx)} />)}
          </tbody>
        </table>
      ) : (
        <div className="wallet-tx-empty">
          <ReceiptText />
          {filter === 'All' ? 'No activity yet' : 'No matching activity'}
        </div>
      )}
      {detail && <ActivityDetail tx={detail} close={() => inspect(undefined)} />}
    </>
  )
  if (!home) return history
  return (
    <section className="portfolio-panel portfolio-activity" aria-label="Wallet activity">
      {history}
    </section>
  )
}
