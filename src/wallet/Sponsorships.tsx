import { useEffect, useId, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronRight, Plus, Wallet, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import AccountFees from './AccountFees'
import { Selector } from './WalletChart'
import { Copy } from '../shared'
import AccountMark, { accountGroups, shortAccount, type Account, type Demo } from './AccountMark'
import { sponsorName, sponsorshipSpent } from './accounts'
import { policyChoice } from './address-policies'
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
  const [recipient, setRecipient] = useState(initial)
  const [amount, setAmount] = useState(String(grant?.limit ?? 5))
  const [cap, setCap] = useState(grant ? grant.maxFeeEth?.toFixed(8).replace(/\.?0+$/, '') ?? '' : '0.0001')
  const [removing, setRemoving] = useState(false)
  const address = recipient.trim().toLowerCase()
  const fees = demo.sponsoredFees.filter(fee => fee.address === address)
  const spent = grant?.spent ?? sponsorshipSpent(fees, address)
  const known = demo.accounts.find(a => a.address === address)
  const name = grant?.name ?? known?.name ?? (address.endsWith('.eth') ? address : shortAccount(address))
  // Older entries only stored the display name.
  const changes = demo.sponsorshipChanges.filter(change =>
    change.address ? change.address === address : change.name === name)
  const error = !grant && recipientError(address, demo)
  const limit = Number(amount)
  const valid = /^\d*\.?\d{0,2}$/.test(amount) && limit >= 0.01 && limit <= 10000
  const budget = valid ? limit : grant?.limit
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
          <span>{known ? 'Sender policy' : address}</span>
          {known ? <strong>{policyChoice(demo.assignments[known.id])}</strong> : <Copy value={address} />}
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
        Network payer <span>{sponsorName}</span>
      </div>}
      {(grant || spent > 0) && budget && !removing && <div className="sponsor-usage" aria-live="polite">
        <div className="sponsor-budget">
          <span><strong>{usd(spent)}</strong> of {usd(budget)} this month</span>
          <span>{usd(Math.max(0, budget - spent))} left</span>
        </div>
        <progress value={Math.min(spent, budget)} max={budget} aria-label="Monthly spending" />
      </div>}
      {removing ? (
        <p>Stop covering fees for {name}? Fees already paid still count toward this month’s limit if you add the account again.</p>
      ) : <>
        <label className="wa-field">
          Monthly limit (USD)
          <input className="wa-amount" value={amount} inputMode="decimal" placeholder="0.00" maxLength={12}
            aria-invalid={!valid} onChange={event => setAmount(event.target.value.replace(',', '.'))} />
        </label>
        {!valid && <div className="wa-error" role="alert">Use $0.01 to $10,000 with up to two decimals.</div>}
        {valid && limit <= spent && <p role="status">This limit leaves no funds for fees this month.</p>}
        <label className="wa-field">
          Max fee per transaction (ETH)
          <input className="wa-amount" value={cap} inputMode="decimal" placeholder="Up to remaining budget"
            aria-invalid={!validCap} onChange={event => setCap(event.target.value.replace(',', '.'))} />
        </label>
        {!validCap && <div className="wa-error" role="alert">Enter a positive ETH amount with up to eight decimals.</div>}
        <p>The sender approves each action. You cover only Ethereum Mainnet fees, including gas used by failed transactions.</p>
        {!known && !error && <p>Terminal can save this rule but can’t verify this account’s support for sponsorship.</p>}
        <p>Each fee counts toward the calendar month’s limit at the quoted ETH/USD rate.</p>
      </>}
      <button className="btn wa-submit" disabled={!removing && (!!error || !valid || !validCap)}>
        {removing ? 'Confirm removal' : grant ? 'Save changes' : 'Add sponsorship'}
      </button>
      {grant && <button className="sponsor-remove" type="button" onClick={() => setRemoving(!removing)}>
        {removing ? 'Cancel' : 'Remove sponsorship'}
      </button>}
      {(grant || fees.length > 0) && !removing && <details className="sponsor-history" open>
        <summary>Fees paid for this account</summary>
        {!fees.length && <p>No fees paid yet.</p>}
        {fees.map(({ time, cost, eth }, index) => (
          <div className="sponsor-fee" key={time + '-' + index}>
            <time dateTime={new Date(time).toISOString()}>{feeTime.format(time)}</time>
            <span>{units(eth)} ETH</span>
            <small>{usd(cost)}</small>
          </div>
        ))}
      </details>}
      {changes.length > 0 && !removing && <details className="sponsor-history">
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
            : <p>The {sponsorName} can only cover fees on Ethereum Mainnet. This subaccount uses Robinhood Chain.</p>}
        </div>
      ) : account && tab === 'Payment'
        ? <AccountFees demo={demo} account={account} />
        : <SponsorshipForm demo={demo} initial={initial} close={() => ref.current?.close()} />}
    </dialog>
  )
}

function RecipientRow({ account, grant, edit }: { account: Recipient; grant?: Grant; edit: () => void }) {
  const descriptionId = useId()
  const { id, name, address } = account
  const readOnly = id === 'meridian'
  const subtitle = readOnly ? 'Robinhood Chain' : id ? shortAccount(address) : undefined
  const status = readOnly ? 'Read-only' : !grant ? 'Sponsor' :
    !grant.active ? 'Paused' : grant.spent >= grant.limit ? 'Limit reached' : 'Active'
  return (
    <button className="sponsor-grant" aria-label={name} aria-haspopup="dialog" onClick={edit}
      aria-describedby={grant ? descriptionId + ' ' + descriptionId + '-amount' : descriptionId}>
      {id ? <AccountMark id={id} /> : <Wallet className="account-mark" />}
      <span className="sponsor-identity">
        {name}
        {subtitle && <small>{subtitle}</small>}
      </span>
      {grant && <span className="sponsor-amount" id={descriptionId + '-amount'}>
        {usd(grant.spent)} of {usd(grant.limit)} this month
        <small>{grant.maxFeeEth ? units(grant.maxFeeEth) + ' ETH per transaction' : 'Monthly limit only'}</small>
      </span>}
      <span className="sponsor-status" id={descriptionId} data-active={status === 'Active'}>{status}</span>
      <ChevronRight size={15} />
    </button>
  )
}

export default function Sponsorships({ demo }: { demo: Demo }) {
  const [params] = useSearchParams()
  useWalletAnchor('sponsorships', 'start', params.has('sponsorships'))
  const [editor, setEditor] = useState<string>()
  const recipients = demo.accounts.filter(a => a.id !== 'personal')
  const groups: { label: string; accounts: Recipient[] }[] = accountGroups(recipients)
  const others = demo.sponsorships.filter(g => !recipients.some(a => a.address === g.address))
  if (others.length) groups.push({ label: 'Other accounts', accounts: others })

  return (
    <section className="portfolio-panel sponsorships" id="sponsorships" tabIndex={-1} aria-labelledby="sponsorships-heading">
      <div className="sponsor-heading">
        <h2 id="sponsorships-heading">Fees you cover</h2>
        <button className="sponsor-add" aria-label="Add sponsorship" aria-haspopup="dialog" onClick={() => setEditor('')}>
          <Plus size={15} />Add<span> sponsorship</span>
        </button>
      </div>
      <div className="sponsor-funding">
        {sponsorName}
        <small>{accountName} funds this paymaster in ETH for each eligible fee on Ethereum Mainnet.</small>
      </div>
      <div className="sponsor-list">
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
