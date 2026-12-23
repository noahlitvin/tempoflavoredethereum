import { useRef, useState } from 'react'
import { ArrowDownLeft, ChevronRight, Gift, Info, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import { usd, type Transfer } from './wallet-data'
import './funding.css'

const choices = [
  { name: 'Receive funds', icon: ArrowDownLeft, hint: 'Transfer supported assets from another wallet.' },
  { name: 'Apple Pay', icon: Apple, hint: 'Buy USDC with Apple Pay.' },
  { name: 'Claim referral code', icon: Gift, hint: '' },
  { name: 'Fund your agent', icon: Machine, hint: 'Add MACH credits for your apps.' },
  { name: 'What is MACH?', icon: Info, hint: '' },
] as const
type Method = typeof choices[number]['name']

function Apple() {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" /></svg>
}

function Machine() {
  return <svg viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="8" cy="8" r="8" fill="black" />
    <path d="M3.5 11V5L8 8 12.5 5V11" stroke="white" strokeWidth="1.3" strokeDasharray="1 1" fill="none" />
  </svg>
}

type FundingProps = {
  home: boolean
  claimed: boolean
  receive: () => void
  confirm: (tx: Transfer) => void
}

export default function Funding({ home, claimed, receive, confirm }: FundingProps) {
  const popup = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [method, choose] = useState<Method>()
  const [raw, setRaw] = useState('')
  const referral = method === 'Claim referral code'
  const agent = method === 'Fund your agent'
  const amount = referral ? 5 : Number(raw)
  const valid = referral ? !claimed && raw.trim().toUpperCase() === 'DEMO'
    : /^\d{1,6}(\.\d{1,2})?$/.test(raw) && amount > 0

  function start(name: Method) {
    popup.current?.hidePopover()
    if (name === 'Receive funds') return receive()
    choose(name)
    setRaw('')
    if (!dialog.current?.open) openDialog(dialog.current)
  }

  return (
    <>
      <div id="wallet-funding" ref={popup} popover="auto">
        {choices.map(({ name, icon: Icon }) => (
          <button key={name} onClick={() => start(name)}><Icon />{name}</button>
        ))}
      </div>
      {home && (
        <section className="portfolio-panel wallet-fund-list">
          <h2>Add funds</h2>
          {choices.filter(item => item.hint).map(({ name, hint }) => (
            <button key={name} onClick={() => start(name)}>
              <span>{name}<small>{hint}</small></span><ChevronRight size={16} />
            </button>
          ))}
        </section>
      )}
      <dialog ref={dialog} className="portfolio-detail wallet-deposit" aria-labelledby="wallet-fund-title"
        onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
        <div>
          <header>
            <h2 id="wallet-fund-title">{method}</h2>
            <button className="icon" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
          </header>
          {method === 'What is MACH?' ? (
            <>
              <p>MACH is a dollar-denominated credit on Tempo for paying participating services. This Ethereum preview uses simulated credits.</p>
              <button className="btn" onClick={() => start('Fund your agent')}>Fund your agent</button>
            </>
          ) : referral && claimed ? <p>You’ve already claimed your demo credits.</p> : (
            <form onSubmit={e => {
              e.preventDefault()
              if (!valid) return
              confirm({ kind: 'Receive', symbol: agent || referral ? 'MACH' : 'USDC', amount,
                from: referral ? 'Referral code' : agent ? 'Agent funding' : 'Apple Pay' })
              dialog.current?.close()
            }}>
              <p>{referral ? 'Enter DEMO to claim $5 in simulated agent credits.'
                : agent ? 'Add simulated MACH credits for your agent.'
                : 'Preview buying USDC with Apple Pay. No payment will be taken.'}</p>
              <label>{referral ? 'Referral code' : 'Amount in USD'}
                <input value={raw} onChange={e => setRaw(e.target.value)} autoComplete="off"
                  inputMode={referral ? 'text' : 'decimal'} placeholder={referral ? 'DEMO' : '0.00'} />
              </label>
              <button className="btn" disabled={!valid}>{referral ? 'Claim demo credits'
                : valid ? 'Simulate adding ' + usd(amount) : 'Simulate deposit'}</button>
            </form>
          )}
        </div>
      </dialog>
    </>
  )
}
