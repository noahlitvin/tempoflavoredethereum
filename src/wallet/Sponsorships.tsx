import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronRight, Plus, Wallet, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import Draft from './Draft'
import AccountFees from './AccountFees'
import { Selector } from './WalletChart'
import { Copy } from '../shared'
import AccountMark, { accountGroups, shortAccount, type Account, type Demo } from './AccountMark'
import { useWalletAnchor } from './useWalletAnchor'
import { accountAddress, accountName, units, usd } from './wallet-data'
import './sponsorships.css'

type Grant = Demo['sponsorships'][number]
type Recipient = Pick<Account, 'name' | 'address'> & { id?: Account['id'] }
const feeTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function recipientError(address: string, demo: Demo) {
  if (!/^0x[\da-f]{40}$/.test(address) && !/^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+eth$/.test(address))
    return 'Enter an Ethereum address or .eth name.'
  if (/^0x0{40}$/.test(address) || address === accountAddress || address === accountName)
    return 'Choose a different account to sponsor.'
  if (demo.accounts.some(a => a.id === 'meridian' && a.address === address))
    return 'This subaccount uses Robinhood Chain. Choose an Ethereum Mainnet account.'
  if (demo.sponsorships.some(grant => grant.address === address))
    return 'This account already has a sponsorship.'
}

function SponsorshipForm({ demo, initial, close }: { demo: Demo; initial: string; close: () => void }) {
  const grant = demo.sponsorships.find(g => g.address === initial)
  const fees = demo.sponsoredFees.filter(fee => fee.address === initial)
  const [recipient, setRecipient] = useState(initial)
  const [amount, setAmount] = useState(String(grant?.limit ?? 5))
  const [cap, setCap] = useState(grant ? grant.maxFeeEth?.toFixed(8).replace(/\.?0+$/, '') ?? '' : '0.0001')
  const [removing, setRemoving] = useState(false)
  const address = recipient.trim().toLowerCase()
  const known = demo.accounts.find(a => a.address === address)
  const name = grant?.name ?? known?.name ?? (address.endsWith('.eth') ? address : shortAccount(address))
  // Older entries only stored the display name.
  const changes = demo.sponsorshipChanges.filter(change =>
    change.address ? change.address === address : change.name === name)
  const error = !grant && recipientError(address, demo)
  const limit = Number(amount)
  const valid = /^\d*\.?\d{0,2}$/.test(amount) && limit >= 0.01 && limit <= 10000
  const maxFeeEth = cap ? Number(cap) : undefined
  const validCap = !cap || (/^\d*\.?\d{0,8}$/.test(cap) && Number.isFinite(maxFeeEth) && Number(cap) > 0)

  return (
    <form onSubmit={event => {
      event.preventDefault()
      if (removing) demo.removeSponsorship(address)
      else {
        if (error || !valid || !validCap) return
        demo.saveSponsorship({ address, name, limit, maxFeeEth, active: grant?.active ?? true })
      }
      close()
    }}>
      {initial ? (
        <div className="sponsor-recipient">
          <span>{known ? 'Approval' : name}</span>
          {known ? <strong>{demo.assignments[known.id].preset} owners</strong> : <Copy value={address} />}
          {grant && !removing && <button className="sponsor-toggle" type="button"
            onClick={() => demo.saveSponsorship({ address, name, limit: grant.limit, maxFeeEth: grant.maxFeeEth, active: !grant.active })}>
            {grant.active ? 'Pause' : 'Resume'}
          </button>}
        </div>
      ) : <>
        <label className="wa-field">
          Address or ENS name
          <input value={recipient} placeholder="0x… or alice.eth" autoComplete="off" autoCapitalize="none"
            spellCheck={false} maxLength={255} aria-invalid={!!address && !!error}
            onChange={event => setRecipient(event.target.value)} />
        </label>
        {address && error && <div className="wa-error" role="alert">{error}</div>}
      </>}
      {!removing && <div className="sponsor-payer">
        Fee payer <Draft topic="fees" /><span>{accountName} · Ethereum</span>
      </div>}
      {grant && !removing && <div className="sponsor-usage">
        <div className="sponsor-budget">
          <span><strong>{usd(grant.spent)}</strong> of {usd(grant.limit)} this month</span>
          <span>{usd(Math.max(0, grant.limit - grant.spent))} left</span>
        </div>
        <progress value={Math.min(grant.spent, grant.limit)} max={grant.limit} aria-label="Monthly spending" />
      </div>}
      {removing ? (
        <p>Remove sponsorship? {accountName} will stop paying network fees for this account. Past fees will stay in recent activity.</p>
      ) : <>
        <label className="wa-field">
          Monthly limit (USD)
          <input className="wa-amount" value={amount} inputMode="decimal" placeholder="0.00" maxLength={12}
            aria-invalid={!valid} onChange={event => setAmount(event.target.value.replace(',', '.'))} />
        </label>
        {!valid && <div className="wa-error" role="alert">Use $0.01 to $10,000 with up to two decimals.</div>}
        {grant && valid && limit <= grant.spent && <p>This limit leaves no funds for fees this month.</p>}
        <label className="wa-field">
          Max fee per transaction (ETH)
          <input className="wa-amount" value={cap} inputMode="decimal" placeholder="Up to remaining budget"
            aria-invalid={!validCap} onChange={event => setCap(event.target.value.replace(',', '.'))} />
        </label>
        {!validCap && <div className="wa-error" role="alert">Enter a positive ETH amount with up to eight decimals.</div>}
        <p>The sender approves the actions. As fee payer, {accountName} covers gas even if execution fails.</p>
      </>}
      <button className="btn wa-submit" disabled={!removing && (!!error || !valid || !validCap)}>
        {removing ? 'Confirm removal' : grant ? 'Save changes' : 'Add sponsorship'}
      </button>
      {grant && <button className="sponsor-remove" type="button" onClick={() => setRemoving(!removing)}>
        {removing ? 'Cancel' : 'Remove sponsorship'}
      </button>}
      {fees.length > 0 && !removing && <details className="sponsor-history" open>
        <summary>Fees paid for this account</summary>
        {fees.map(({ time, cost, eth }, index) => (
          <div className="sponsor-fee" key={time + '-' + index}>
            <time dateTime={new Date(time).toISOString()}>{feeTime.format(time)}</time>
            <span>{units(eth)} ETH</span>
            <small>{usd(cost)}</small>
          </div>
        ))}
      </details>}
      {initial && changes.length > 0 && !removing && <details className="sponsor-history">
        <summary>Sponsorship history</summary>
        {changes.map(({ time, detail }, index) => (
          <div className="sponsor-fee" key={time + '-' + index}>
            <time dateTime={new Date(time).toISOString()}>{feeTime.format(time)}</time>
            <span>{detail}</span>
          </div>
        ))}
      </details>}
    </form>
  )
}

function AccountFeeDialog({ demo, initial, close }: { demo: Demo; initial: string; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => openDialog(ref.current), [])
  const account = demo.accounts.find(a => a.address === initial)
  const [tab, setTab] = useState<'Payment' | 'Sponsorship'>(account ? 'Payment' : 'Sponsorship')
  const title = account?.name ?? (initial ? 'Sponsorship settings' : 'Add sponsorship')
  return (
    <dialog ref={ref} className="wallet-action sponsor-dialog" aria-labelledby="fee-title" onClose={close}
      onClick={event => { if (event.currentTarget === event.target) ref.current?.close() }}>
      <div className="account-fee-heading">
        <header>
          {account && <AccountMark id={account.id} />}
          <h2 id="fee-title">{title}</h2>
          {account && <Copy value={account.address} />}
          <button className="icon" type="button" aria-label="Close" onClick={() => ref.current?.close()}><X size={18} /></button>
        </header>
        {account && <Selector name="Account fees" options={['Payment', 'Sponsorship']} value={tab} select={setTab} />}
      </div>
      {account?.id === 'meridian' ? (
        <div className="subaccount-fees">
          <div className="wa-row">Network<span>Robinhood Chain</span></div>
          {tab === 'Payment'
            ? <>
                <div className="wa-row">Implementation<span>{demo.implementations[account.id].name}</span></div>
                <p>This subaccount is read-only in Terminal.</p>
              </>
            : <p>Sponsorship from {accountName} covers Ethereum Mainnet only. It does not cover Robinhood Chain.</p>}
        </div>
      ) : account && tab === 'Payment'
        ? <AccountFees demo={demo} account={account} />
        : <SponsorshipForm demo={demo} initial={initial} close={() => ref.current?.close()} />}
    </dialog>
  )
}

function RecipientRow({ account, grant, edit }: { account: Recipient; grant?: Grant; edit: () => void }) {
  const { id, name, address } = account
  const readOnly = id === 'meridian'
  const subtitle = readOnly ? 'Robinhood Chain' : name !== address ? shortAccount(address) : undefined
  const status = readOnly ? 'Read-only' : !grant ? 'Sponsor' :
    !grant.active ? 'Paused' : grant.spent >= grant.limit ? 'Limit reached' : 'Active'
  return (
    <button className="sponsor-grant" aria-label={name} aria-haspopup="dialog" onClick={edit}>
      {id ? <AccountMark id={id} /> : <Wallet className="account-mark" />}
      <span className="sponsor-identity">
        {name}
        {subtitle && <small>{subtitle}</small>}
      </span>
      {grant && <span className="sponsor-amount">{usd(grant.spent)} of {usd(grant.limit)} this month</span>}
      <span className="sponsor-status" data-active={status === 'Active'}>{status}</span>
      <ChevronRight size={15} />
    </button>
  )
}

export default function Sponsorships({ demo, children }: { demo: Demo; children?: ReactNode }) {
  const [params] = useSearchParams()
  useWalletAnchor('sponsorships', 'start', params.has('sponsorships'))
  const [editor, setEditor] = useState<string>()
  const recipients = demo.accounts.filter(a => a.id !== 'personal')
  const groups: { label: string; accounts: Recipient[] }[] = accountGroups(recipients)
  const others = demo.sponsorships.filter(g => !recipients.some(a => a.address === g.address))
  if (others.length) groups.push({ label: 'Other accounts', accounts: others })

  return (
    <section className="sponsorships" id="sponsorships" tabIndex={-1} aria-labelledby="sponsorships-heading">
      <div className="sponsor-heading">
        <h2 id="sponsorships-heading">Accounts</h2>
        <button className="sponsor-add" aria-haspopup="dialog" onClick={() => setEditor('')}><Plus size={15} />Add sponsorship</button>
      </div>
      <div className="portfolio-panel sponsor-list">
        {children}
        {groups.map(({ label, accounts }) => (
          <div key={label} role="group" aria-label={label}>
            <div className="sponsor-group-label">{label}</div>
            {accounts.map(account => (
              <RecipientRow key={account.address} account={account}
                grant={demo.sponsorships.find(g => g.address === account.address)}
                edit={() => setEditor(account.address)} />
            ))}
          </div>
        ))}
        {!groups.length && <p>Add an address to start covering its network fees.</p>}
      </div>
      {editor !== undefined && <AccountFeeDialog demo={demo} initial={editor} close={() => setEditor(undefined)} />}
    </section>
  )
}
