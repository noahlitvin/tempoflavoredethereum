import { policyTarget } from './address-policies'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Bot, PenLine, ShieldCheck, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import { ActivityIcon, feeOnly, timeLabel } from './WalletActivity'
import { ownerSigner } from './useAgentAccess'
import FeeReview, { useFeeQuote } from './FeeReview'
import { accountInfo, owner, networkName } from './accounts'
import { tokens, units } from './wallet-data'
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
  const [source, change] = useState(tx.source ?? demo.defaultPayer(owner(tx), tx.network))
  const error = demo.stagedError(tx.id, source)
  const approvals = tx.approvals ?? []
  const payer = approvals.length ? tx.source! : source
  const quote = useFeeQuote(demo.payerFor(tx, payer), approvals.length ? tx.quoteExpires : undefined)
  function refresh() {
    if (approvals.length) demo.resetApprovals(tx.id)
    quote.refresh()
  }
  const safe = owner(tx) === 'treasury'
  const two = demo.needsTwo(tx)
  const approving = two && approvals.length < 2
  const [choice, choose] = useState('')
  const signers = [...demo.access.signers.keys()].filter(name => !approvals.includes(name))
  const signer = demo.ownerOnly(tx) ? ownerSigner.name : signers.includes(choice) ? choice : signers[0]
  const action = demo.simulation ? 'Simulate' : !two ? 'Sign' : !approving ? 'Execute' : safe && approvals.includes('You') ? 'Simulate Alice' : 'Approve'

  function decide(sign: boolean) {
    if (sign && quote.expired) return
    const done = sign ? demo.signStaged(tx.id, source, signer, quote.expires) : demo.rejectStaged(tx.id)
    if (done && sign && approving) return
    close()
    announce(!done ? 'Request unavailable' : sign ? demo.simulation ? 'Simulated locally' : 'Executed in demo account' : 'Request rejected')
  }

  return (
    <dialog className="wallet-action staged-review" ref={ref} aria-labelledby="review-title" onClose={close}
      onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
      <form onSubmit={e => { e.preventDefault(); if (!error) decide(true) }}>
        <header>
          <h2 id="review-title">{tx.operation?.title ?? (tx.kind === 'Send' ? 'Review transfer' : 'Review swap')}</h2>
          <span>{demo.simulation ? 'Simulation' : 'Demo account'}</span>
          <button type="button" className="icon" aria-label="Close" onClick={() => ref.current?.close()}><X /></button>
        </header>
        {tx.operation && <p className="wallet-operation-detail">{tx.operation.detail}</p>}
        {feeOnly(tx)
          ? <div className="wa-field"><strong>No token transfer</strong></div>
          : <Amount label={tx.operation ? 'Amount' : 'You send'} amount={tx.amount} symbol={tx.symbol} />}
        {tx.kind === 'Swap'
          ? <Amount label="You receive" amount={tx.toAmount} symbol={tx.toSymbol} />
          : <div className="wa-field">To<strong>{tx.recipient}</strong></div>}
        <dl>
          <dt>Prepared by</dt><dd>{tx.app}</dd>
          <dt>Account</dt><dd>{demo.simulation?.name ?? accountInfo[owner(tx)].name}</dd>
          <dt>Network</dt><dd>{networkName(tx)}</dd>
          {safe && <>
            <dt>Approvals</dt><dd>{approvals.length} of 2</dd>
            <dt>Owners</dt><dd>{['You', 'Alice', 'Bob'].map(name => (approvals.includes(name) ? '✓ ' : '') + name).join(' · ')}</dd>
          </>}
        </dl>
        {two && !safe && (
          <section className="private-approvals" aria-label={demo.isPrivate(policyTarget(tx)) ? 'Private approvals' : 'Approvals'}>
            <div>Approvals <span>{approvals.length} of 2</span></div>
            {approvals.map(name => <div key={name}><strong>{name}</strong>Approved</div>)}
            {approving && <label>Sign with
              <select value={signer} onChange={event => choose(event.target.value)}>
                {signers.map(name => <option key={name}>{name}</option>)}
              </select>
            </label>}
          </section>
        )}
        <FeeReview quote={{ ...quote, refresh }} demo={demo} tx={tx} source={payer} change={approvals.length ? undefined : change} />
        {error
          ? <div role="alert" className="wa-error">{error}</div>
          : <small>{demo.simulation ? 'Only your simulated balances will change.' : two ? 'Approvals lock the fee payer. Execution updates demo balances.' : 'Signing updates only your demo balance and history.'}</small>}
        <footer>
          <button type="button" className="btn" onClick={() => decide(false)}>Reject</button>
          <button type="submit" className="btn wa-submit" disabled={!!error || quote.expired}><PenLine size={15} />{action}</button>
        </footer>
      </form>
    </dialog>
  )
}

export default function StagedActivity({ demo, announce }: { demo: Demo; announce: (message: string) => void }) {
  const [params, setParams] = useSearchParams()
  const [id, select] = useState<string>()
  const linked = params.get('review')
  const selected = demo.staged.find(tx => tx.id === (id ?? linked))
  function closeReview() {
    select(undefined)
    if (!linked) return
    const next = new URLSearchParams(params)
    next.delete('review')
    setParams(next, { replace: true, preventScrollReset: true })
  }
  if (!demo.staged.length) return (
    <section className="staged-empty">
      <PenLine size={22} />
      <h2>{demo.simulation ? 'No proposals to simulate' : 'No transactions to sign'}</h2>
      {demo.simulation ? (
        <p>Propose a transaction in <Link to="/terminal/protocols">Terminal Chat</Link> to simulate it here.</p>
      ) : demo.scope === 'meridian' ? (
        <p>Meridian Predict is read-only in this preview.</p>
      ) : demo.scope === 'treasury' ? (
        <p>Transactions proposed by Safe owners or in <Link to="/terminal/protocols">Terminal Chat</Link> appear here for review.</p>
      ) : (
        <p>Review transactions proposed by <Link to="/terminal/security">connected apps</Link> or in <Link to="/terminal/protocols">Terminal Chat</Link>.</p>
      )}
    </section>
  )

  return (
    <section className="staged-panel">
      <h2>Proposed transactions</h2>
      {demo.staged.map(tx => (
        <button className="staged-request" key={tx.id} aria-haspopup="dialog" onClick={() => select(tx.id)}>
          <span className="wallet-tx-description">
            <ActivityIcon tx={tx} fallback={owner(tx) === 'treasury' ? ShieldCheck : tx.app === 'You' ? PenLine : Bot} />
            <span>{owner(tx) === 'treasury' ? 'Treasury Safe' : tx.app}
              <small>{demo.needsTwo(tx) ? (tx.approvals?.length ?? 0) + ' of 2 approvals' : demo.simulation?.name ?? accountInfo[owner(tx)].name} · {tx.network ?? 'Ethereum'}</small>
            </span>
          </span>
          <span className="staged-description">
            {tx.operation ? <>
              {tx.operation.title}
              <small>{tx.operation.detail}{feeOnly(tx) && ' No token transfer.'}</small>
            </> : <>
              {tx.kind} {units(tx.amount)} {tx.symbol}
              <small>{tx.kind === 'Swap' ? 'For ' + units(tx.toAmount) + ' ' + tx.toSymbol : 'To ' + tx.recipient}</small>
            </>}
          </span>
          <time dateTime={new Date(tx.time).toISOString()}>{timeLabel(tx.time)}</time>
          <span className="staged-open">{tx.approvals?.length === 2 ? 'Execute' : 'Review'}</span>
        </button>
      ))}
      {selected && <Review key={selected.id} tx={selected} demo={demo} close={closeReview} announce={announce} />}
    </section>
  )
}
