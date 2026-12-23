import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDownLeft, ArrowRightLeft, ArrowUpRight, Check, ChevronDown, ChevronUp,
  ReceiptText, SlidersHorizontal, Upload, X,
} from 'lucide-react'
import { exportPage } from '../csv'
import { openDialog } from '../openDialog'
import { Copy } from '../shared'
import { tokens, units, type Entry } from './wallet-data'
import './wallet-activity.css'

const labels = { All: 'All', Send: 'Sent', Receive: 'Received', Swap: 'Swapped' }
const icons = { Send: ArrowUpRight, Receive: ArrowDownLeft, Swap: ArrowRightLeft }
type Filter = keyof typeof labels

function timeLabel(time: number) {
  const minutes = Math.floor((Date.now() - time) / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return minutes + 'm ago'
  if (minutes < 1440) return Math.floor(minutes / 60) + 'h ago'
  return new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function party(tx: Entry) {
  if (tx.kind === 'Swap') return ''
  return tx.kind === 'Send' ? tx.recipient : tx.from ?? 'Demo deposit'
}

function exportActivity(rows: Entry[]) {
  exportPage(rows.map(tx => ({
    'Time (UTC)': new Date(tx.time).toISOString(),
    Type: labels[tx.kind],
    'From/to': party(tx),
    Amount: tx.amount,
    Token: tx.symbol,
    'Swap output': tx.kind === 'Swap' ? tx.toAmount : '',
    'Output token': tx.kind === 'Swap' ? tx.toSymbol : '',
    Status: 'Simulated',
  })), 'wallet-activity')
}

function ActivityDetail({ tx, close }: { tx: Entry; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => openDialog(dialog.current), [])
  const title = labels[tx.kind] + ' ' + tx.symbol
  return (
    <dialog ref={dialog} className="portfolio-detail" aria-label={title} onClose={close}
      onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
      <div>
        <header>
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
        </header>
        <dl>
          <dt>Amount</dt><dd>{units(tx.amount)} {tx.symbol}</dd>
          {tx.kind === 'Swap'
            ? <><dt>Received</dt><dd>{units(tx.toAmount)} {tx.toSymbol}</dd></>
            : <><dt>{tx.kind === 'Send' ? 'To' : 'From'}</dt><dd>{party(tx)}</dd></>}
          <dt>Date</dt><dd>{new Date(tx.time).toLocaleString()}</dd>
          <dt>Status</dt><dd>Simulated</dd>
        </dl>
      </div>
    </dialog>
  )
}

function ActivityRow({ tx, open }: { tx: Entry; open: () => void }) {
  const Icon = icons[tx.kind]
  const icon = tokens.find(token => token.symbol === tx.symbol)?.icon
  const fromTo = party(tx)
  const address = /^0x[0-9a-f]{40}$/i.test(fromTo)
  const copyable = address || fromTo.includes('.')
  return (
    <tr className="portfolio-entry" onClick={open}>
      <td><time dateTime={new Date(tx.time).toISOString()}>{timeLabel(tx.time)}</time></td>
      <td>
        <button className="wallet-tx-description" aria-haspopup="dialog">
          <i><Icon /></i>
          {labels[tx.kind]} {tx.symbol}{tx.kind === 'Swap' && ' → ' + tx.toSymbol}
        </button>
      </td>
      <td>
        <div className="wallet-tx-party">
          <span>{address ? fromTo.slice(0, 6) + '…' + fromTo.slice(-4) : fromTo || '—'}</span>
          {copyable && <Copy value={fromTo} />}
        </div>
      </td>
      <td>
        <div className="wallet-tx-amount">
          {icon ? <img src={icon} alt="" width={16} height={16} /> : <b>M</b>}
          <span>{units(tx.amount)} <span>{tx.symbol}</span></span>
        </div>
      </td>
    </tr>
  )
}

export default function WalletActivity({ entries, home }: { entries: Entry[]; home?: boolean }) {
  const [filter, choose] = useState<Filter>('All')
  const [ascending, sort] = useState(false)
  const [detail, inspect] = useState<Entry>()
  const id = useId()
  const popup = useRef<HTMLDivElement>(null)
  const filtered = entries
    .filter(tx => filter === 'All' || tx.kind === filter)
    .sort((a, b) => ascending ? a.time - b.time : b.time - a.time)
  const rows = home ? filtered.slice(0, 5) : filtered

  return (
    <section className="portfolio-panel portfolio-activity" aria-label="Wallet activity">
      {home && <h2><Link to="/wallet/activity">Activity</Link></h2>}
      <div className="wallet-activity-tools">
        <button popoverTarget={id} onClick={event => {
          const rect = event.currentTarget.getBoundingClientRect()
          if (popup.current) {
            popup.current.style.top = rect.bottom + 6 + 'px'
            popup.current.style.right = window.innerWidth - rect.right + 'px'
          }
        }}>
          <SlidersHorizontal />{filter === 'All' ? 'Filter' : labels[filter]}
        </button>
        <div className="wallet-tx-filters" ref={popup} popover="auto" id={id} role="group" aria-label="Activity type">
          {(Object.keys(labels) as Filter[]).map(kind => (
            <button key={kind} aria-pressed={kind === filter} onClick={() => {
              choose(kind)
              popup.current?.hidePopover()
            }}>
              {labels[kind]}{kind === filter && <Check />}
            </button>
          ))}
        </div>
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
            {rows.map((tx, i) => <ActivityRow key={tx.time + '-' + i} tx={tx} open={() => inspect(tx)} />)}
          </tbody>
        </table>
      ) : (
        <div className="wallet-tx-empty">
          <ReceiptText />
          {filter === 'All' ? 'No activity yet' : 'No matching activity'}
        </div>
      )}
      {detail && <ActivityDetail tx={detail} close={() => inspect(undefined)} />}
    </section>
  )
}
