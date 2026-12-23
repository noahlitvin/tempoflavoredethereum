import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import type { useDemoWallet } from './useDemoWallet'
import { chatPlan } from './chat-session'
import { accountName, units, usd } from './wallet-data'
import TokenIcon from './TokenIcon'
import './wallet-action.css'
import './funding.css'

export default function VeniceCredits({ demo }: { demo: ReturnType<typeof useDemoWallet> }) {
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const [raw, setRaw] = useState('')
  const amount = Number(raw)
  const valid = /^\d{1,6}(\.\d{1,2})?$/.test(raw) && amount > 0
  const propose = demo.privatePolicy && amount >= demo.threshold
  const insufficient = demo.baseUSDC < 0.01 || (valid && amount > demo.baseUSDC)

  return (
    <>
      <button className="chat-budget" aria-label="Venice credits" aria-haspopup="dialog"
        aria-description={usd(demo.credits) + ' available via x402'} onClick={() => {
          setRaw('')
          openDialog(dialog.current)
        }}>
        {usd(demo.credits)} <span>credits</span><Plus size={14} />
      </button>
      <dialog ref={dialog} className="wallet-action" aria-labelledby="credits-title"
        onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
        <form onSubmit={e => {
          e.preventDefault()
          if (valid && !insufficient && demo.topUp(amount)) {
            dialog.current?.close()
            if (propose) navigate('/terminal/activity?proposed=1')
          }
        }}>
          <header>
            <h2 id="credits-title">Venice credits</h2>
            <span>Demo account</span>
            <button className="icon" type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
          </header>
          <div className="wa-field">
            <label htmlFor="credit-amount">Top-up in USDC</label>
            <div className="wa-row">
              <input id="credit-amount" className="wa-amount" inputMode="decimal" autoComplete="off"
                placeholder="0.00" value={raw} onChange={e => setRaw(e.target.value.replace(',', '.'))} />
              <span className="wa-picker">
                <TokenIcon icon="/brand/tokens/USDC.png" network="Base" size={22} />USDC
              </span>
            </div>
          </div>
          <dl className="fund-summary">
            <dt>From</dt><dd>{accountName} · Base</dd>
            <dt>Available</dt><dd>{units(demo.baseUSDC)} USDC</dd>
            <dt>Network fee</dt><dd>Sponsored</dd>
            <dt>x402 balance</dt><dd>{usd(demo.credits)}{valid && !insufficient && ' → ' + usd(demo.credits + amount)}</dd>
          </dl>
          {insufficient && (
            <p className="fund-note" role="status">
              Insufficient USDC. <Link to="/terminal/assets?fund=base" onClick={() => {
                demo.selectAccount('personal')
                dialog.current?.close()
              }}>Add USDC on Base</Link>
            </p>
          )}
          <p className="fund-note">Simulated replies use {usd(chatPlan.messageCost)} each. <Link to="/terminal/security">Manage Terminal Chat</Link></p>
          <button className="btn wa-submit" disabled={!valid || insufficient}>{propose ? 'Propose top-up' : 'Simulate top-up'}</button>
        </form>
      </dialog>
    </>
  )
}
