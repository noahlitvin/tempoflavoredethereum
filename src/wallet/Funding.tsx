import { useRef, useState } from 'react'
import { ArrowDownLeft, ChevronRight, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import { usd, type Transfer } from './wallet-data'
import './funding.css'

const choices = [
  { name: 'Receive funds', icon: ArrowDownLeft, hint: 'Transfer supported assets from another wallet.' },
  { name: 'Apple Pay', icon: Apple, hint: 'Buy USDC with Apple Pay.' },
] as const
type Method = typeof choices[number]['name']

function Apple() {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" /></svg>
}

type FundingProps = {
  home: boolean
  receive: () => void
  confirm: (tx: Transfer) => void
}

export default function Funding({ home, receive, confirm }: FundingProps) {
  const popup = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [raw, setRaw] = useState('')
  const amount = Number(raw)
  const valid = /^\d{1,6}(\.\d{1,2})?$/.test(raw) && amount > 0

  function start(name: Method) {
    popup.current?.hidePopover()
    if (name === 'Receive funds') return receive()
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
          {choices.map(({ name, hint }) => (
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
            <h2 id="wallet-fund-title">Apple Pay</h2>
            <button className="icon" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
          </header>
          <form onSubmit={e => {
            e.preventDefault()
            if (!valid) return
            confirm({ kind: 'Receive', symbol: 'USDC', amount, from: 'Apple Pay' })
            dialog.current?.close()
          }}>
            <p>Preview buying USDC with Apple Pay. No payment will be taken.</p>
            <label>Amount in USD
              <input value={raw} onChange={e => setRaw(e.target.value)} autoComplete="off"
                inputMode="decimal" placeholder="0.00" />
            </label>
            <button className="btn" disabled={!valid}>
              {valid ? 'Simulate adding ' + usd(amount) : 'Simulate deposit'}
            </button>
          </form>
        </div>
      </dialog>
    </>
  )
}
