import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, KeyRound, LoaderCircle, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import { CowMark } from '../ServiceMarks'
import type { Demo } from './AccountMark'
import { feeLabel, type FeeOption } from './accounts'
import { chatPlan } from './chat-session'
import TokenIcon from './TokenIcon'
import { VeniceFeeError } from './VeniceCredits'
import { accountName, tokens, units, usd } from './wallet-data'
import './wallet-action.css'
import './funding.css'
import './chat-setup.css'

const steps = {
  authorize: { number: 1, title: 'Enable chat', action: 'Authorize key' },
  bridge: { number: 2, title: 'Swap to USDC on Base', action: 'Swap and bridge' },
  topup: { number: 3, title: 'Top up Venice', action: 'Top up Venice' },
  ready: { number: 3, title: 'Chat is ready', action: 'Start chatting' },
}

const { topUp, mainnetFee, days, limit, ethPrice, messageCost } = chatPlan
type Review = Pick<Demo, 'chat' | 'baseUSDC'> & { fee?: FeeOption }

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
      <p className="fund-note">This browser can use your Venice credits for replies in Terminal Chat. You approve top-ups and trades separately. Revoke access anytime in Security.</p>
    </>
  )
}

function BridgeReview({ chat, baseUSDC }: Review) {
  const { bridgeUsd, reserve } = chat
  return (
    <>
      <div className="wa-field">
        <div className="setup-line">
          <TokenIcon icon={tokens[0].icon} size={24} />
          <div>ETH<small>{accountName} · Ethereum</small></div>
          <div>{usd(bridgeUsd)}<small>{units(bridgeUsd / ethPrice)} ETH</small></div>
        </div>
        <div className="setup-line">
          <TokenIcon icon={tokens[1].icon} network="Base" size={24} />
          <div>USDC<small>{accountName} · Base</small></div>
          <div>{units(bridgeUsd)} USDC</div>
        </div>
      </div>
      <dl className="fund-summary">
        <dt>Route</dt><dd><CowMark />CoW Swap</dd>
        <dt>Balance on Base</dt><dd>{units(baseUSDC)} → {units(baseUSDC + bridgeUsd)} USDC</dd>
        <dt>Mainnet fee</dt><dd>{usd(mainnetFee)}</dd>
        <dt>Total from {accountName}</dt><dd>{usd(bridgeUsd + mainnetFee)} in ETH</dd>
      </dl>
      {!chat.bridgeError && <p className="fund-note">
        You need {topUp} USDC for Venice{reserve > 0 && <> plus {units(reserve)} USDC for the Base network fee</>}.
        CoW Swap sends the remaining {units(bridgeUsd)} USDC to the same address on Base.
      </p>}
    </>
  )
}

function VeniceReview({ chat, baseUSDC, fee }: Review) {
  const ready = chat.stage === 'ready'
  return (
    <>
      <div className="wa-field setup-line">
        <img src="/brand/models/venice.svg" alt="" width="24" height="24" />
        <div>Venice<small>x402</small></div>
        <div>{usd(ready ? chat.credits : topUp)}</div>
      </div>
      <dl className="fund-summary">
        {ready ? (
          <>
            <dt>Terminal Chat</dt><dd className="setup-connected"><Check size={16} />Connected</dd>
            <dt>Remaining on Base</dt><dd>{units(baseUSDC)} USDC</dd>
            <dt>Per reply</dt><dd>{units(messageCost)} USDC</dd>
          </>
        ) : (
          <>
            <dt>From</dt><dd>{accountName} · Base</dd>
            <dt>Available</dt><dd>{units(baseUSDC)} USDC</dd>
            <dt>Payment via x402</dt><dd>{topUp} USDC</dd>
            <dt>Network fee</dt><dd>{fee ? feeLabel(fee) + ' · ' + fee.provider : 'Unavailable'}</dd>
          </>
        )}
      </dl>
      {(ready || (fee && !chat.bridgeError)) && <p className="fund-note">{ready
        ? 'Venice replies use simulated credits. Review proposed transactions in Activity.'
        : 'Each reply draws from your Venice balance.'}</p>}
    </>
  )
}

type Props = { demo: Demo; onClose: () => void; onReady: () => void }

export function ChatSetup({ demo, onClose, onReady }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState<Review | null>(null)
  const { chat, baseUSDC } = pending ?? demo
  const { stage } = chat
  const [count] = useState(chat.funded ? 1 : chat.bridgeUsd > 0 ? 3 : 2)
  const step = steps[stage]
  const current = Math.min(step.number, count)
  const fee = pending ? pending.fee : demo.veniceFee(topUp)
  const feeUnavailable = !fee && (stage === 'topup' || (stage === 'bridge' && !chat.reserve))
  const error = feeUnavailable || ((stage === 'bridge' || stage === 'topup') && chat.bridgeError)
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
    if (pending || error) return
    if (stage === 'ready') return onReady()
    if (stage === 'authorize') return demo.authorizeChat()
    setPending({ chat, baseUSDC, fee })
    if (stage === 'bridge') demo.bridgeChat()
    else demo.fundChat()
  }

  return (
    <dialog ref={dialog} className="wallet-action chat-setup" aria-labelledby="setup-title"
      onClose={onClose} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}>
      <form onSubmit={event => { event.preventDefault(); advance() }}>
        <header>
          <h2 id="setup-title" aria-live="polite">{step.title}</h2>
          <span>Demo<span> · {current} of {count}</span></span>
          <button className="icon" type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
        </header>
        <div className="setup-progress" aria-hidden="true">
          {Array.from({ length: count }, (_, i) => <i key={i} data-active={i < current} />)}
        </div>
        {stage === 'authorize' && <KeyReview />}
        {stage === 'bridge' && <BridgeReview chat={chat} baseUSDC={baseUSDC} />}
        {(stage === 'topup' || stage === 'ready') && <VeniceReview chat={chat} baseUSDC={baseUSDC} fee={fee} />}
        {feeUnavailable ? <VeniceFeeError demo={demo} /> : error && <p className="fund-note" role="alert">{error} {chat.needsEth
          ? <Link to="/terminal?chat=1">Add ETH with Apple Pay</Link>
          : <Link to="/terminal/security">Review signers</Link>}</p>}
        <button className="btn wa-submit" disabled={!!pending || !!error} aria-live="polite">
          {pending
            ? <><LoaderCircle size={16} />{stage === 'bridge' ? 'Bridging to Base…' : 'Adding credits…'}</>
            : step.action}
        </button>
      </form>
    </dialog>
  )
}
