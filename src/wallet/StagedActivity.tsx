import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bot, PenLine, X } from 'lucide-react'
import { CowMark } from '../ServiceMarks'
import { openDialog } from '../openDialog'
import { timeLabel } from './WalletActivity'
import { accountName, tokens, units } from './wallet-data'
import type { StagedTransfer, useDemoWallet } from './useDemoWallet'
import './staged-activity.css'

type Demo = ReturnType<typeof useDemoWallet>

function Amount({ label, amount, symbol }: { label: string; amount: number; symbol: string }) {
  return (
    <div className="wa-field">
      {label}
      <div className="wa-row">
        <strong className="wa-amount">{units(amount)}</strong>
        <span className="wa-picker">
          <img src={tokens.find(t => t.symbol === symbol)?.icon} width={23} height={23} alt="" />
          {symbol}
        </span>
      </div>
    </div>
  )
}

function Review({ tx, demo, close, announce }: {
  tx: StagedTransfer
  demo: Demo
  close: () => void
  announce: (message: string) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => openDialog(ref.current), [])
  const error = demo.stagedError(tx.id)

  function decide(sign: boolean) {
    const done = sign ? demo.signStaged(tx.id) : demo.rejectStaged(tx.id)
    close()
    announce(!done ? 'Request unavailable' : sign ? 'Signed in demo account' : 'Request rejected')
  }

  return (
    <dialog className="wallet-action staged-review" ref={ref} aria-labelledby="review-title" onClose={close}
      onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
      <form onSubmit={e => { e.preventDefault(); if (!error) decide(true) }}>
        <header>
          <h2 id="review-title">Review {tx.kind === 'Send' ? 'transfer' : 'swap'}</h2>
          <span>Demo account</span>
          <button type="button" className="icon" aria-label="Close" onClick={() => ref.current?.close()}><X /></button>
        </header>
        <Amount label="You send" amount={tx.amount} symbol={tx.symbol} />
        {tx.kind === 'Swap'
          ? <Amount label="You receive" amount={tx.toAmount} symbol={tx.toSymbol} />
          : <div className="wa-field">To<strong>{tx.recipient}</strong></div>}
        <dl>
          <dt>Prepared by</dt><dd>{tx.app}</dd>
          <dt>Account</dt><dd>{accountName}</dd>
          <dt>Network</dt><dd>Ethereum Mainnet</dd>
        </dl>
        {error
          ? <div role="alert" className="wa-error">{error}</div>
          : <small>Signing updates only your demo balance and history.</small>}
        <footer>
          <button type="button" className="btn" onClick={() => decide(false)}>Reject</button>
          <button type="submit" className="btn wa-submit" disabled={!!error}><PenLine size={15} />Sign</button>
        </footer>
      </form>
    </dialog>
  )
}

export default function StagedActivity({ demo, announce }: { demo: Demo; announce: (message: string) => void }) {
  const [id, select] = useState<string>()
  const selected = demo.staged.find(tx => tx.id === id)
  if (!demo.staged.length) return (
    <section className="portfolio-panel staged-empty">
      <PenLine size={22} />
      <h2>No transactions to sign</h2>
      <p>Requests from <Link to="/terminal/keys">connected apps</Link> and <Link to="/terminal/protocols/cowswap">CoW Swap chat</Link> will appear here.</p>
    </section>
  )

  return (
    <section className="portfolio-panel staged-panel">
      <h2>Awaiting signature</h2>
      {demo.staged.map(tx => (
        <button className="staged-request" key={tx.id} aria-haspopup="dialog" onClick={() => select(tx.id)}>
          <span className="wallet-tx-description">
            <i>{tx.kind === 'Swap' ? <CowMark /> : <Bot />}</i>
            {tx.app}
          </span>
          <span className="staged-description">
            {tx.kind === 'Swap' ? 'Swap' : 'Send'} {units(tx.amount)} {tx.symbol}
            <small>{tx.kind === 'Swap' ? 'For ' + units(tx.toAmount) + ' ' + tx.toSymbol : 'To ' + tx.recipient}</small>
          </span>
          <time dateTime={new Date(tx.time).toISOString()}>{timeLabel(tx.time)}</time>
          <span className="staged-open">Review</span>
        </button>
      ))}
      {selected && <Review tx={selected} demo={demo} close={() => select(undefined)} announce={announce} />}
    </section>
  )
}
