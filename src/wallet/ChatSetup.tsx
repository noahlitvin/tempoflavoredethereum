import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, KeyRound, LoaderCircle, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import { CowMark } from '../ServiceMarks'
import type { Demo } from './AccountMark'
import { chatPlan } from './chat-session'
import TokenIcon from './TokenIcon'
import { accountName, tokens, units, usd } from './wallet-data'
import './wallet-action.css'
import './funding.css'
import './chat-setup.css'

const steps = {
  authorize: { number: 1, title: 'Enable chat', action: 'Authorize key' },
  bridge: { number: 2, title: 'Fund this browser', action: 'Swap and bridge' },
  topup: { number: 3, title: 'Top up Venice', action: 'Top up Venice' },
  ready: { number: 3, title: 'Chat is ready', action: 'Start chatting' },
}

const { topUp, gasReserve, baseFee, mainnetFee, days, limit, ethPrice, messageCost } = chatPlan
const total = topUp + gasReserve + mainnetFee

function KeyReview() {
  return (
    <>
      <div className="wa-field setup-line">
        <KeyRound size={22} />
        <div>Terminal Chat<small>This browser</small></div>
      </div>
      <dl className="fund-summary">
        <dt>Permission</dt><dd>Venice inference only</dd>
        <dt>Daily limit</dt><dd>{usd(limit)}</dd>
        <dt>Expires in</dt><dd>{days} days</dd>
      </dl>
      <p className="fund-note">This key lets your browser pay for replies across protocol chats. You approve top-ups and trades separately. Revoke access anytime in Keys.</p>
    </>
  )
}

function BridgeReview({ chat }: { chat: Demo['chat'] }) {
  return (
    <>
      <div className="wa-field">
        <div className="setup-line">
          <TokenIcon icon={tokens[0].icon} size={24} />
          <div>ETH<small>{accountName} · Ethereum</small></div>
          <div>{usd(topUp)}<small>{units(topUp / ethPrice)} ETH</small></div>
        </div>
        <div className="setup-line">
          <TokenIcon icon={tokens[1].icon} network="Base" size={24} />
          <div>USDC<small>Terminal Chat · Base</small></div>
          <div>{topUp} USDC</div>
        </div>
      </div>
      <dl className="fund-summary">
        <dt>Route</dt><dd><CowMark />CoW Swap</dd>
        <dt>ETH for gas on Base</dt><dd>{usd(gasReserve)}</dd>
        <dt>Mainnet fee</dt><dd>{usd(mainnetFee)}</dd>
        <dt>Total from {accountName}</dt><dd>{usd(total)} in ETH</dd>
      </dl>
      {chat.stage === 'bridge' && chat.bridgeError
        ? <p className="fund-note" role="alert">{chat.bridgeError} {chat.needsEth
          ? <Link to="/terminal?chat=1">Add ETH with Apple Pay</Link>
          : <Link to="/terminal/keys">Review signers</Link>}</p>
        : <p className="fund-note">You’ll move USDC and a little ETH for gas into a separate wallet for this browser.</p>}
    </>
  )
}

function VeniceReview({ chat, ready }: { chat: Demo['chat']; ready: boolean }) {
  return (
    <>
      <div className="wa-field setup-line">
        <img src="/brand/models/venice.svg" alt="" width="24" height="24" />
        <div>Venice<small>Prepaid credits</small></div>
        <div>{usd(ready ? chat.credits : topUp)}</div>
      </div>
      <dl className="fund-summary">
        {ready ? (
          <>
            <dt>Terminal Chat</dt><dd className="setup-connected"><Check size={16} />Connected</dd>
            <dt>Gas left on Base</dt><dd>{usd(chat.gasUsd)} in ETH</dd>
            <dt>Per message</dt><dd>{usd(messageCost)}</dd>
          </>
        ) : (
          <>
            <dt>From</dt><dd>Terminal Chat · Base</dd>
            <dt>Payment via x402</dt><dd>{topUp} USDC</dd>
            <dt>Base fee</dt><dd>{usd(baseFee)} in ETH</dd>
          </>
        )}
      </dl>
      <p className="fund-note">{ready
        ? 'Replies use simulated credits. Transactions stay in Proposed until you approve them.'
        : 'Pay once from your browser wallet. Each reply uses prepaid credits without another wallet prompt.'}</p>
    </>
  )
}

type Props = { demo: Demo; onClose: () => void; onReady: () => void }

export function ChatSetup({ demo, onClose, onReady }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState<'bridge' | 'topup' | null>(null)
  const { chat } = demo
  const stage = pending ?? chat.stage
  const step = steps[stage]
  useEffect(() => openDialog(dialog.current), [])
  useEffect(() => {
    if (!pending) return
    const timeout = window.setTimeout(() => setPending(null), 850)
    return () => window.clearTimeout(timeout)
  }, [pending])
  useEffect(() => {
    dialog.current?.scrollTo(0, 0)
    dialog.current?.focus({ preventScroll: true })
  }, [stage])

  function advance() {
    if (pending) return
    if (stage === 'ready') return onReady()
    if (stage === 'authorize') return demo.authorizeChat()
    setPending(stage)
    if (stage === 'bridge') demo.bridgeChat()
    else demo.fundChat()
  }

  return (
    <dialog ref={dialog} className="wallet-action chat-setup" aria-labelledby="setup-title"
      onClose={onClose} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}>
      <form onSubmit={event => { event.preventDefault(); advance() }}>
        <header>
          <h2 id="setup-title" aria-live="polite">{step.title}</h2>
          <span>Demo · {step.number} of 3</span>
          <button className="icon" type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
        </header>
        <div className="setup-progress" aria-hidden="true">
          {[1, 2, 3].map(n => <i key={n} data-active={n <= step.number} />)}
        </div>
        {stage === 'authorize' && <KeyReview />}
        {stage === 'bridge' && <BridgeReview chat={chat} />}
        {(stage === 'topup' || stage === 'ready') && <VeniceReview chat={chat} ready={stage === 'ready'} />}
        <button className="btn wa-submit" disabled={!!pending || (stage === 'bridge' && !!chat.bridgeError)} aria-live="polite">
          {pending
            ? <><LoaderCircle size={16} />{pending === 'bridge' ? 'Bridging to Base…' : 'Adding credits…'}</>
            : step.action}
        </button>
      </form>
    </dialog>
  )
}
