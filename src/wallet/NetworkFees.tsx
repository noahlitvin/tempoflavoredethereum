import { useRef } from 'react'
import { ChevronRight, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import AccountFees from './AccountFees'
import AccountMark, { shortAccount, type Account, type Demo } from './AccountMark'
import { units, usd } from './wallet-data'
import Sponsorships from './Sponsorships'
import './wallet-settings.css'

const feeTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function PersonalFees({ demo, account }: { demo: Demo; account: Account }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { name, address, id } = account
  const { payments, spent } = demo.personalFees()
  return (
    <div role="group" aria-label="Logged in">
      <div className="sponsor-group-label">Logged in</div>
      <button className="sponsor-grant" aria-label={name} aria-haspopup="dialog" onClick={() => openDialog(dialog.current)}>
        <AccountMark id={id} />
        <span className="sponsor-identity">{name}<small>{shortAccount(address)}</small></span>
        <span className="sponsor-amount">{usd(spent)} this month</span>
        <span className="sponsor-status">History</span>
        <ChevronRight size={15} />
      </button>
      <dialog className="wallet-action sponsor-dialog" aria-labelledby="personal-fees-title" ref={dialog}
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}>
        <form method="dialog">
          <header>
            <h2 id="personal-fees-title">Fees for {name}</h2>
            <button className="icon" aria-label="Close"><X size={18} /></button>
          </header>
          <div className="wa-field">
            <div className="wa-row">Paid this month<strong>{usd(spent)}</strong></div>
          </div>
          {payments.map(({ time, network, amount, symbol, cost }, index) => (
            <div className="personal-fee" key={time + '-' + index}>
              <div>{network}<small><time dateTime={new Date(time).toISOString()}>{feeTime.format(time)}</time></small></div>
              <div>{units(amount)} {symbol}<small>{symbol === 'USDC' ? 'Paymaster' : 'Direct'} · {usd(cost)}</small></div>
            </div>
          ))}
          {!payments.length && <p>No fees paid this month.</p>}
        </form>
      </dialog>
    </div>
  )
}

export default function NetworkFees({ demo }: { demo: Demo }) {
  if (demo.simulation) return <p className="simulation-note">Choose how to pay network fees when you review a transaction.</p>

  const primary = demo.accounts.find(a => a.id === 'personal')!
  return (
    <div className="wallet-network-fees">
      <AccountFees demo={demo} account={primary} />
      <Sponsorships demo={demo}><PersonalFees demo={demo} account={primary} /></Sponsorships>
    </div>
  )
}
