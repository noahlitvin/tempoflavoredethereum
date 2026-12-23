import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownUp, Check, MessageCircle } from 'lucide-react'
import { quoteSwap, swapRate, type useDemoWallet } from './useDemoWallet'
import FeeReview from './FeeReview'
import { owner } from './accounts'
import { proposalPath, tokens, units, type Transfer } from './wallet-data'
import './swap-preview.css'

type Demo = ReturnType<typeof useDemoWallet>
type Symbol = 'ETH' | 'USDC'
export type SwapRequest = { sell: Symbol; amount: number }

function pendingSwap(demo: Demo, sell: Symbol, amount: number) {
  return demo.staged.find(tx => owner(tx) === demo.accountId && tx.kind === 'Swap' && tx.app === 'CoW Swap' &&
    tx.symbol === sell && tx.amount === amount && tx.toSymbol === (sell === 'ETH' ? 'USDC' : 'ETH'))
}

export function StageSwap({ demo, sell, amount }: SwapRequest & { demo: Demo }) {
  if (demo.accountId === 'meridian') return <span>Switch accounts to propose a swap.</span>
  const pending = pendingSwap(demo, sell, amount)
  return pending ? (
    <Link className="stage-swap" to={proposalPath(pending.id)}><Check size={15} />View proposal</Link>
  ) : (
    <button type="button" className="stage-swap" onClick={() => demo.stageSwap(sell, amount)}>Propose swap</button>
  )
}

function Coin({ symbol }: { symbol: Symbol }) {
  return (
    <span className="swap-preview-coin">
      <img width="20" height="20" src={tokens.find(token => token.symbol === symbol)?.icon} alt="" />
      {symbol}
    </span>
  )
}

export default function SwapPreview({ onAsk, demo }: { onAsk: (question: string) => void; demo: Demo }) {
  const [sell, setSell] = useState<Symbol>('USDC')
  const [draft, setDraft] = useState('500')
  const [review, setReview] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const buy = sell === 'ETH' ? 'USDC' : 'ETH'
  const amount = Number(draft)
  const received = quoteSwap(sell, amount)
  const valid = amount > 0 && received >= 1e-8
  const funded = amount <= (demo.assets.find(asset => asset.symbol === sell)?.amount ?? 0)
  const pending = pendingSwap(demo, sell, amount)

  const [source, change] = useState(demo.defaultPayer(demo.accountId))
  const tx: Transfer = {
    kind: 'Swap', app: 'CoW Swap', symbol: sell, amount, account: demo.accountId,
    toSymbol: buy, toAmount: Number(received.toFixed(8)),
  }
  const needsApproval = demo.needsTwo(tx)

  function submit() {
    if (valid && funded && !pending && demo.confirm(tx, source)) setSubmitted(true)
  }

  function reverse() {
    setSell(buy)
    setDraft(valid ? units(received).replaceAll(',', '') : '')
  }

  return (
    <div className="swap-preview">
      <div className="swap-preview-field">
        <span>You sell</span>
        <div>
          {review
            ? <span>{units(amount)}</span>
            : <input aria-label={'Amount to sell in ' + sell} inputMode="decimal" autoComplete="off"
                placeholder="0" value={draft} onChange={event => {
                  const value = event.target.value.replace(',', '.')
                  if (/^\d{0,10}(\.\d{0,8})?$/.test(value)) setDraft(value)
                }} />}
          <Coin symbol={sell} />
        </div>
      </div>
      {!review && (
        <button type="button" className="swap-preview-reverse" onClick={reverse} aria-label="Switch tokens">
          <ArrowDownUp size={15} />
        </button>
      )}
      <div className="swap-preview-field">
        <span>You receive</span>
        <div>
          <output>{valid ? units(received) : '0'}</output>
          <Coin symbol={buy} />
        </div>
      </div>
      <div className="swap-preview-rate">
        <span>Simulated quote</span>
        <span>1 ETH = {units(swapRate)} USDC</span>
      </div>
      {review && funded && !submitted && !pending && <FeeReview demo={demo} tx={tx} source={source} change={change} />}
      {review && <p role="status">
        {submitted && needsApproval ? 'Sent for approval.' : submitted ? 'Swap completed in your demo account.'
          : pending ? 'This swap is already in Proposed.'
          : !funded ? 'Insufficient ' + sell + ' balance.'
          : demo.account.name + ' · Ethereum Mainnet · Demo only'}
      </p>}
      <div className="swap-preview-actions">
        <button type="button" disabled={!valid} onClick={() => { setReview(!review); setSubmitted(false) }}>
          {submitted ? 'New swap' : review ? 'Edit swap' : 'Review swap'}
        </button>
        {review && (submitted && !needsApproval ? <Link to="/terminal/activity?history=1">View history</Link>
          : pending ? <Link to={proposalPath(pending.id)}>View proposal</Link>
          : <button type="button" disabled={!funded || !demo.payerFor(tx, source)} onClick={submit}>{needsApproval ? 'Propose swap' : 'Simulate swap'}</button>)}
      </div>
      {!submitted && <button type="button" className="swap-preview-ask" onClick={() => onAsk(valid
        ? 'How would a CoW Swap auction handle my swap of ' + units(amount) + ' ' + sell + ' for ' + buy + '?'
        : 'How does a CoW Swap batch auction work?')}>
        <MessageCircle size={15} /> Ask in chat
      </button>}
    </div>
  )
}
