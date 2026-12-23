import { useEffect, useRef, useState } from 'react'
import { Pencil, Plus, Wallet, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import { Copy } from '../shared'
import AccountMark, { shortAccount, type Demo } from './AccountMark'
import Draft from './Draft'
import { Selector } from './WalletChart'
import { accountInfo } from './accounts'
import { accountAddress, accountName, usd } from './wallet-data'
import './sponsorships.css'

type Grant = Demo['sponsorships'][number]
const treasury = accountInfo.treasury
const feeTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function recipientError(address: string, grants: Grant[]) {
  if (!/^0x[\da-f]{40}$/.test(address) && !/^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+eth$/.test(address))
    return 'Enter an Ethereum address or .eth name.'
  if (/^0x0{40}$/.test(address) || address === accountAddress || address === accountName)
    return 'Choose a different account to sponsor.'
  if (grants.some(grant => grant.address === address))
    return 'This account already has a sponsorship.'
}

function GrantDialog({ demo, grant, close }: { demo: Demo; grant?: Grant; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => openDialog(ref.current), [])
  const [recipient, setRecipient] = useState(grant?.address ?? '')
  const [amount, setAmount] = useState(String(grant?.limit ?? 5))
  const [removing, setRemoving] = useState(false)
  const address = recipient.trim().toLowerCase()
  const name = grant?.name ?? (address === treasury.address ? treasury.name :
    address.endsWith('.eth') ? address : shortAccount(address))
  const error = !grant && recipientError(address, demo.sponsorships)
  const limit = Number(amount)
  const valid = /^\d*\.?\d{0,2}$/.test(amount) && limit >= 0.01 && limit <= 10000
  const title = removing ? 'Remove sponsorship?' : grant ? 'Edit sponsorship' : 'Add sponsorship'

  return (
    <dialog ref={ref} className="wallet-action sponsor-dialog" aria-labelledby="sponsor-title" onClose={close}
      onClick={event => { if (event.currentTarget === event.target) ref.current?.close() }}>
      <form onSubmit={event => {
        event.preventDefault()
        if (removing) demo.removeSponsorship(address)
        else {
          if (error || !valid) return
          demo.saveSponsorship({ address, name, limit, active: grant?.active ?? true })
        }
        ref.current?.close()
      }}>
        <header>
          <h2 id="sponsor-title">{title}</h2>
          <button className="icon" type="button" aria-label="Close" onClick={() => ref.current?.close()}><X size={18} /></button>
        </header>
        {grant ? (
          <div className="wa-field">
            <strong>{name}</strong>
            {name !== address && <code>{address}</code>}
            {usd(grant.spent)} spent this month
          </div>
        ) : <>
          <label className="wa-field">
            Address or ENS name
            <input value={recipient} placeholder="0x… or alice.eth" autoComplete="off" autoCapitalize="none"
              spellCheck={false} maxLength={255} aria-invalid={!!address && !!error}
              onChange={event => setRecipient(event.target.value)} />
          </label>
          {address && error && <div className="wa-error" role="alert">{error}</div>}
          {!demo.sponsorships.some(g => g.address === treasury.address) &&
            <button className="sponsor-preset" type="button" aria-pressed={address === treasury.address}
              onClick={() => setRecipient(treasury.address)}>
              <AccountMark id="treasury" />{treasury.name}<small>{shortAccount(treasury.address)}</small>
            </button>}
        </>}
        {removing ? (
          <p>{accountName} will stop paying network fees for this account. Past fees will stay in recent activity.</p>
        ) : <>
          <label className="wa-field">
            Monthly limit (USD)
            <input className="wa-amount" value={amount} inputMode="decimal" placeholder="0.00" maxLength={12}
              aria-invalid={!valid} onChange={event => setAmount(event.target.value.replace(',', '.'))} />
          </label>
          {!valid && <div className="wa-error" role="alert">Use $0.01 to $10,000 with up to two decimals.</div>}
          {grant && valid && limit <= grant.spent && <p>This limit leaves no funds for fees this month.</p>}
          <p>In this demo, {accountName} pays network fees in ETH on Ethereum Mainnet. Limits reset each month.</p>
        </>}
        <button className="btn wa-submit" disabled={!removing && (!!error || !valid)}>
          {removing ? 'Confirm removal' : grant ? 'Save changes' : 'Add sponsorship'}
        </button>
        {grant && <button className="sponsor-remove" type="button" onClick={() => setRemoving(!removing)}>
          {removing ? 'Cancel' : 'Remove sponsorship'}
        </button>}
      </form>
    </dialog>
  )
}

function Usage({ spent, limit }: { spent: number; limit: number }) {
  return (
    <div className="sponsor-usage">
      <strong>{usd(spent)}</strong> of {usd(limit)}
      <div aria-hidden="true"><div style={{ width: Math.min(100, spent / limit * 100) + '%' }} /></div>
    </div>
  )
}

function FeeComparison() {
  const [method, setMethod] = useState<'ERC-4337' | 'Frames'>('ERC-4337')
  const frames = method === 'Frames'
  return (
    <div className="sponsor-comparison">
      <div>
        <Selector name="Compare sponsorship methods" options={['ERC-4337', 'Frames']} value={method} select={setMethod} />
        <Draft topic={frames ? 'frameFees' : 'paymaster'} />
      </div>
      <p aria-live="polite">{frames
        ? <>In one native transaction, the sender would approve the transfer and <strong>{accountName}</strong> would approve the ETH fee. The draft requires submission outside the public mempool for separate payers.</>
        : <>A <strong>bundler</strong> submits the sender’s UserOperation and pays ETH. The <strong>EntryPoint</strong> contract reimburses the bundler from a <strong>paymaster</strong> deposit funded by {accountName}.</>}
      </p>
    </div>
  )
}

export default function Sponsorships({ demo }: { demo: Demo }) {
  const [editor, setEditor] = useState<Grant | 'new'>()
  const [result, setResult] = useState<{ address: string; error?: string }>()
  const grants = demo.sponsorships
  const spent = grants.reduce((sum, grant) => sum + grant.spent, 0)
  const limit = grants.reduce((sum, grant) => sum + grant.limit, 0)

  return (
    <div className="sponsorships">
      <section className="portfolio-panel sponsor-overview">
        <div>
          <h3>Network fees</h3>
          <p><strong>{accountName}</strong> covers the $0.04 demo fee in ETH on Ethereum Mainnet. It counts toward the sender’s monthly sponsorship limit, with no USDC charge.</p>
        </div>
        {!!limit && <div>
          <small>This month · All listed accounts</small>
          <Usage spent={spent} limit={limit} />
        </div>}
        <FeeComparison />
      </section>
      <section>
        <div className="sponsor-heading">
          <h3>Sponsored accounts</h3>
          <button aria-haspopup="dialog" onClick={() => setEditor('new')}><Plus size={15} />Add sponsorship</button>
        </div>
        <div className="portfolio-panel sponsor-list">
          {!grants.length && <p>No sponsored accounts yet. Add an address and set a monthly limit to get started.</p>}
          {grants.map(grant => {
            const { address, name, active } = grant
            const status = !active ? 'Paused' : grant.spent >= grant.limit ? 'Limit reached' : 'Active'
            return (
              <section className="sponsor-grant" key={address} aria-label={name}>
                <div className="sponsor-account">
                  {address === treasury.address ? <AccountMark id="treasury" /> : <Wallet className="account-mark" />}
                  <div>
                    <strong>{name}</strong>
                    {address === treasury.address && <small>{shortAccount(address)}</small>}
                  </div>
                  <Copy value={address} />
                </div>
                <span className="sponsor-status" data-active={status === 'Active'}>{status}</span>
                <div className="sponsor-grant-limit">
                  <small>Spent this month</small><Usage spent={grant.spent} limit={grant.limit} />
                </div>
                <div className="sponsor-actions">
                  <button disabled={!active} onClick={() => setResult({ address, error: demo.trySponsorship(address) })}>
                    Simulate $0.04 fee
                  </button>
                  <button onClick={() => {
                    setResult(undefined)
                    demo.saveSponsorship({ address, name, limit: grant.limit, active: !active })
                  }}>{active ? 'Pause' : 'Resume'}</button>
                  <button aria-label="Edit sponsorship" data-tooltip="Edit sponsorship" aria-haspopup="dialog"
                    onClick={() => setEditor(grant)}><Pencil size={14} /></button>
                </div>
                {result?.address === address && <small role={result.error ? 'alert' : 'status'}>
                  {result.error ?? 'Simulated a $0.04 network fee paid by ' + accountName + '.'}
                </small>}
              </section>
            )
          })}
        </div>
      </section>
      <section>
        <div className="sponsor-heading"><h3>Recent fees</h3></div>
        <div className="portfolio-panel sponsor-list">
          {!demo.sponsoredFees.length && <p>No sponsored fees yet.</p>}
          {demo.sponsoredFees.slice(0, 10).map(({ name, time, cost, address }, index) => (
            <div className="sponsor-fee" key={address + time + index}>
              <strong>{name}</strong>
              <time dateTime={new Date(time).toISOString()}>{feeTime.format(time)}</time>
              <span>{usd(cost)}</span>
            </div>
          ))}
        </div>
      </section>
      {editor && <GrantDialog demo={demo} grant={editor === 'new' ? undefined : editor} close={() => {
        setEditor(undefined)
        setResult(undefined)
      }} />}
    </div>
  )
}
