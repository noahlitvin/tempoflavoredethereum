import { useRef } from 'react'
import { Check, ChevronRight, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import { personalFeeHistory } from './accounts'
import AccountMark, { shortAccount, type Account, type Demo } from './AccountMark'
import { accountName, tokens, units, usd } from './wallet-data'
import Sponsorships from './Sponsorships'
import TokenIcon from './TokenIcon'
import { Selector } from './WalletChart'
import './wallet-settings.css'

const feeTokens = [
  { value: 'eth', asset: tokens[0], detail: 'Your account pays the network directly.' },
  { value: 'usdc', asset: tokens[1], detail: 'A paymaster pays in ETH. You reimburse it in USDC.' },
] as const

function AccountFees({ demo, account: { id, name, address } }: { demo: Demo; account: Account }) {
  const { automatic, token, allowSponsor } = demo.feePreferences(id)
  const covered = id === 'treasury' && demo.sponsorships.some(g => g.address === address && g.active && g.spent < g.limit)
  const fallback = token === 'usdc' ? 'ETH' : 'USDC'
  return (
    <section className="portfolio-panel wallet-account-fees">
      <header>
        <h2>{demo.scope === 'all' ? name : 'How you pay'}</h2>
        <Selector name={name + ' Payment method'} options={['Automatic', 'Manual']}
          value={automatic ? 'Automatic' : 'Manual'}
          select={choice => demo.setFeePreferences(id, { automatic: choice === 'Automatic' })} />
      </header>
      {automatic && <div className="fee-sponsor-choice">
        <div>
          Allow app sponsorship
          <small>Let apps cover your fees before using your balance.</small>
        </div>
        <button className="wallet-switch" role="switch" aria-checked={allowSponsor}
          aria-label={name + ' Allow app sponsorship'}
          onClick={() => demo.setFeePreferences(id, { allowSponsor: !allowSponsor })} />
      </div>}
      {automatic && covered && <div className="fee-sponsor-choice">
        <div>Sponsored by {accountName}<small>Your monthly allowance covers eligible fees on Ethereum Mainnet.</small></div>
      </div>}
      <div>
        {automatic ? 'Preferred token' : 'Payment token'}
        <div className="fee-tokens" role="group" aria-label={name + ' Preferred token'}>
          {feeTokens.map(({ value, asset, detail }) => (
            <button key={value} aria-label={asset.symbol} aria-pressed={token === value}
              onClick={() => demo.setFeePreferences(id, { token: value })}>
              <TokenIcon icon={asset.icon} size={24} />
              <span>{asset.symbol}<small>{detail}</small></span>
              {token === value && <Check size={16} aria-hidden="true" />}
            </button>
          ))}
        </div>
      </div>
      <small aria-live="polite">
        {automatic ? 'If your ' + token.toUpperCase() + ' balance is too low, Terminal tries ' + fallback + ' on the same network.'
          : 'Use only ' + token.toUpperCase() + ' by default.'} You can switch when you review a transaction.
      </small>
    </section>
  )
}

const feeTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function PersonalFees({ demo }: { demo: Demo }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { name, address, id } = demo.account
  const { payments, spent } = personalFeeHistory(demo.activity)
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
  if (demo.scope === 'meridian') return <p className="simulation-note">Network fee settings are unavailable for this read-only subaccount.</p>

  const accounts = demo.accounts.filter(a => a.id !== 'meridian' && (demo.scope === 'all' || demo.scope === a.id))
  return (
    <div className="wallet-network-fees">
      {accounts.map(account => <AccountFees key={account.id} demo={demo} account={account} />)}
      {demo.accountId === 'personal' && <Sponsorships demo={demo}><PersonalFees demo={demo} /></Sponsorships>}
    </div>
  )
}
