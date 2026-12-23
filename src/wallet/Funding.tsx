import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDownLeft, ArrowRight, ArrowUpRight, CheckCircle2, ChevronDown, ChevronRight, MessageCircle, Plus, X } from 'lucide-react'
import { Copy } from '../shared'
import { openDialog } from '../openDialog'
import { accountName, tokens, units, usd, type Transfer } from './wallet-data'
import type { useDemoWallet } from './useDemoWallet'
import { chatPlan } from './chat-session'
import TokenIcon from './TokenIcon'
import './wallet-action.css'
import './funding.css'

const choices = [
  { name: 'Receive funds', icon: ArrowDownLeft, hint: 'Transfer supported assets from another wallet.' },
  { name: 'Apple Pay', icon: Apple, hint: 'Buy ETH on Ethereum Mainnet with Stripe.' },
] as const
type Method = typeof choices[number]['name']

const options = [
  { symbol: 'USDC', network: 'Base' },
  { symbol: 'ETH', network: 'Base' },
  { symbol: 'ETH', network: undefined },
] as const

function Apple() {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" /></svg>
}

// Stripe's standalone checkout accepts asset and network filters, never a demo address.
const checkout = 'https://crypto.link.com/?destination_currency=eth&destination_network=ethereum&supported_destination_currencies=eth&supported_destination_networks=ethereum'

function StripeHandoff({ address, simulate }: { address: string; simulate: () => void }) {
  const example = '0xDEMO-' + address.slice(2, 6) + '-' + address.slice(-4)
  return (
    <div className="stripe-handoff">
      <div className="stripe-asset">
        <TokenIcon icon={tokens[0].icon} size={36} />
        <div>ETH<small>Ethereum Mainnet</small></div>
      </div>
      <div className="wa-field">
        Demo address
        <div className="wa-row">
          <code>{example}</code>
          <Copy value={example} label="Copy" />
        </div>
      </div>
      <p className="fund-note">This demo address can’t receive ETH. For a real purchase, enter your own Ethereum address on Stripe and verify it before paying.</p>
      <a className="btn wa-submit" href={checkout} target="_blank" rel="noopener noreferrer">
        Continue to Stripe <ArrowUpRight size={16} />
      </a>
      <small>Opens crypto.link.com · Apple Pay where available</small>
      <button className="fund-simulate" type="button" onClick={simulate}>Simulate a deposit</button>
    </div>
  )
}

type FundingProps = {
  quickActions: HTMLDivElement | null
  demo: ReturnType<typeof useDemoWallet>
  openApplePay?: boolean
  home: boolean
  receive: () => void
  confirm: (tx: Transfer) => void
}

const chatPath = '/terminal/protocols'

export function ChatFunding({ demo, open }: { demo: FundingProps['demo']; open: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [, setParams] = useSearchParams()
  const { stage, canBuy, needsEth } = demo.chat
  const ready = stage === 'ready'
  const destination = ready ? chatPath : chatPath + '?setup=1'

  useEffect(() => {
    if (open) openDialog(dialog.current)
  }, [open])

  return (
    <>
      {ready && (
        <Link className="wallet-pending chat-entry" to={chatPath}>
          <MessageCircle aria-hidden="true" size={17} />
          Open Terminal Chat
          <ChevronRight aria-hidden="true" size={16} />
        </Link>
      )}
      {open && (
        <dialog ref={dialog} className="wallet-action wallet-deposit chat-funding" aria-labelledby="chat-funding-title"
          onClose={() => setParams(params => { params.delete('chat'); return params }, { replace: true })}
          onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
          <form onSubmit={e => {
            e.preventDefault()
            if (canBuy) demo.buyChatEth()
          }}>
            <header>
              <h2 id="chat-funding-title">{canBuy ? 'Buy ETH' : 'ETH received'}</h2>
              <span>Demo account</span>
              <button type="button" className="icon" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
            </header>
            <div className="wa-field" role="status">
              <div className="wa-row">
                {canBuy ? 'You pay' : 'Added to ' + accountName}
                {!canBuy && <CheckCircle2 size={18} className="positive" />}
              </div>
              <strong className="wa-amount">{usd(chatPlan.purchase)}</strong>
              <div className="stripe-asset">
                <TokenIcon icon={tokens[0].icon} size={30} />
                <div>{units(chatPlan.purchase / chatPlan.ethPrice)} ETH<small>Ethereum Mainnet</small></div>
              </div>
            </div>
            {canBuy ? (
              <>
                <dl className="fund-summary">
                  <dt>To</dt><dd>{demo.account.name}</dd>
                  <dt>Exchange rate</dt><dd>1 ETH = {usd(chatPlan.ethPrice)}</dd>
                </dl>
                <p className="fund-note">You can use ETH to get USDC on Base for chat. This demo won’t charge you.</p>
                <button className="btn wa-submit"><Apple />Simulate Apple Pay</button>
                {!needsEth && <Link className="fund-simulate" replace to={destination}>Use existing ETH</Link>}
              </>
            ) : (
              <>
                <p className="fund-note">Your demo ETH is ready. Continue to Terminal Chat to set up Venice.</p>
                <Link className="btn wa-submit" replace to={destination}>Continue to chat <ArrowRight size={16} /></Link>
              </>
            )}
          </form>
        </dialog>
      )}
    </>
  )
}

export default function Funding({ demo, quickActions, openApplePay, home, receive, confirm }: FundingProps) {
  const popup = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [, setParams] = useSearchParams()
  const [simulate, setSimulate] = useState(false)
  const [raw, setRaw] = useState('')
  const [index, setIndex] = useState(0)
  const { symbol, network } = options[index]
  const token = tokens.find(t => t.symbol === symbol)!
  const amount = Number(raw)
  const valid = /^\d{1,6}(\.\d{1,2})?$/.test(raw) && amount > 0
  const received = valid ? Number((amount / token.price).toFixed(8)) : 0

  useEffect(() => {
    if (openApplePay && !dialog.current?.open) {
      setSimulate(true)
      setRaw('')
      setIndex(0)
      openDialog(dialog.current)
    }
  }, [openApplePay])

  function start(name: Method) {
    popup.current?.hidePopover()
    quickActions?.closest('dialog')?.close()
    if (name === 'Receive funds') return receive()
    setSimulate(false)
    setRaw('')
    setIndex(0)
    if (!dialog.current?.open) openDialog(dialog.current)
  }

  return (
    <>
      {quickActions && createPortal(<>
        <button className="wallet-add" popoverTarget="wallet-funding"><Plus />Add funds</button>
        <div id="wallet-funding" ref={popup} popover="auto">
          {choices.map(({ name, icon: Icon }) => (
            <button key={name} onClick={() => start(name)}><Icon />{name}</button>
          ))}
        </div>
      </>, quickActions)}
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
      <dialog ref={dialog} className="wallet-action wallet-deposit" aria-labelledby="wallet-fund-title"
        onClose={() => {
          if (openApplePay) setParams(params => { params.delete('fund'); return params }, { replace: true })
        }}
        onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
        <form onSubmit={e => {
          e.preventDefault()
          if (!simulate || !valid) return
          confirm({ kind: 'Receive', symbol, amount: received, network, from: 'Apple Pay' })
          dialog.current?.close()
        }}>
          <header>
            <h2 id="wallet-fund-title"><Apple />Apple Pay</h2>
            <span>Demo account</span>
            <button type="button" className="icon" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
          </header>
          {!simulate ? (
            <StripeHandoff address={demo.account.address} simulate={() => setSimulate(true)} />
          ) : (
            <>
              <div className="wa-field">
                <label htmlFor="fund-amount">Amount in USD</label>
                <div className="wa-row">
                  <input className="wa-amount" id="fund-amount" value={raw} autoComplete="off"
                    inputMode="decimal" placeholder="0.00" onChange={e => setRaw(e.target.value.replace(',', '.'))} />
                  <strong>USD</strong>
                </div>
              </div>
              <div className="wa-field">
                <div className="wa-row">
                  <span>Receive</span>
                  <span className="wa-picker">
                    <TokenIcon icon={token.icon} network={network} size={22} />
                    {symbol} on {network ?? 'Ethereum'}<ChevronDown size={15} />
                    <select aria-label="Asset and network" value={index} onChange={e => setIndex(Number(e.target.value))}>
                      {options.map((item, i) => (
                        <option key={i} value={i}>{item.symbol} on {item.network ?? 'Ethereum'}</option>
                      ))}
                    </select>
                  </span>
                </div>
                <strong className="wa-amount">{units(received)}</strong>
              </div>
              <dl className="fund-summary">
                <dt>To</dt><dd>{demo.account.name}</dd>
                <dt>Exchange rate</dt><dd>1 {symbol} = {usd(token.price)}</dd>
                <dt>Fees</dt><dd>{usd(0)}</dd>
              </dl>
              <p className="fund-note">Simulated quote. No payment will be taken.</p>
              <button className="btn wa-submit" disabled={!valid}>
                {valid ? 'Simulate adding ' + usd(amount) : 'Simulate deposit'}
              </button>
            </>
          )}
        </form>
      </dialog>
    </>
  )
}
