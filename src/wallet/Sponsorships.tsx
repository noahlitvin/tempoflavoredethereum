import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pencil, Plus, ShieldCheck, Wallet, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import { ChainMark } from '../ChainDialog'
import Draft from './Draft'
import { Copy } from '../shared'
import AccountMark, { shortAccount, type Demo } from './AccountMark'
import ChangeLog from './ChangeLog'
import { useWalletAnchor } from './useWalletAnchor'
import { accountInfo } from './accounts'
import { accountAddress, accountName, units, usd } from './wallet-data'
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
  const [cap, setCap] = useState(grant ? grant.maxFeeEth?.toFixed(8).replace(/\.?0+$/, '') ?? '' : '0.0001')
  const [removing, setRemoving] = useState(false)
  const address = recipient.trim().toLowerCase()
  const name = grant?.name ?? (address === treasury.address ? treasury.name :
    address.endsWith('.eth') ? address : shortAccount(address))
  const error = !grant && recipientError(address, demo.sponsorships)
  const limit = Number(amount)
  const valid = /^\d*\.?\d{0,2}$/.test(amount) && limit >= 0.01 && limit <= 10000
  const maxFeeEth = cap ? Number(cap) : undefined
  const validCap = !cap || (/^\d*\.?\d{0,8}$/.test(cap) && Number.isFinite(maxFeeEth) && Number(cap) > 0)
  const title = removing ? 'Remove sponsorship?' : grant ? 'Edit sponsorship' : 'Add sponsorship'

  return (
    <dialog ref={ref} className="wallet-action sponsor-dialog" aria-labelledby="sponsor-title" onClose={close}
      onClick={event => { if (event.currentTarget === event.target) ref.current?.close() }}>
      <form onSubmit={event => {
        event.preventDefault()
        if (removing) demo.removeSponsorship(address)
        else {
          if (error || !valid || !validCap) return
          demo.saveSponsorship({ address, name, limit, maxFeeEth, active: grant?.active ?? true })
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
          <label className="wa-field">
            Max fee per transaction (ETH)
            <input className="wa-amount" value={cap} inputMode="decimal" placeholder="Up to remaining budget"
              aria-invalid={!validCap} onChange={event => setCap(event.target.value.replace(',', '.'))} />
          </label>
          {!validCap && <div className="wa-error" role="alert">Enter a positive ETH amount with up to eight decimals.</div>}
          <p>{accountName} approves only the fee on Ethereum Mainnet. The sender approves the actions. Fees can still apply if those actions fail.</p>
        </>}
        <button className="btn wa-submit" disabled={!removing && (!!error || !valid || !validCap)}>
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

export default function Sponsorships({ demo }: { demo: Demo }) {
  const [params] = useSearchParams()
  useWalletAnchor('sponsorships', 'start', params.has('sponsorships'))
  const [editor, setEditor] = useState<Grant | 'new'>()
  const grants = demo.sponsorships
  const spent = grants.reduce((sum, grant) => sum + grant.spent, 0)
  const limit = grants.reduce((sum, grant) => sum + grant.limit, 0)

  return (
    <section className="sponsorships" id="sponsorships" tabIndex={-1} aria-labelledby="sponsorships-heading">
      <div className="sponsor-heading">
        <h2 id="sponsorships-heading">Sponsorships</h2>
        <button aria-haspopup="dialog" onClick={() => setEditor('new')}><Plus size={15} />Add sponsorship</button>
      </div>
      <section className="portfolio-panel sponsor-list" aria-label="Sponsored accounts">
        <div className="sponsor-overview">
          <div>
            <small>Fee payer <Draft topic="fees" /></small>
            <strong><AccountMark id="personal" />{accountName}</strong>
          </div>
          <div>
            <small>Network</small>
            <strong><ChainMark name="Ethereum" />Ethereum Mainnet</strong>
          </div>
          <div>
            <small>Paid in</small>
            <strong>ETH</strong>
          </div>
          {grants.length > 1 && <div>
            <small>Monthly usage · Listed accounts</small>
            <Usage spent={spent} limit={limit} />
          </div>}
        </div>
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
                <div className="sponsor-budget"><small>Spent this month</small><small>{usd(Math.max(0, grant.limit - grant.spent))} left</small></div>
                <Usage spent={grant.spent} limit={grant.limit} />
                {grant.maxFeeEth && <small>Max {units(grant.maxFeeEth)} ETH per transaction</small>}
              </div>
              <div className="sponsor-actions">
                <button onClick={() => demo.saveSponsorship({ address, name, limit: grant.limit, maxFeeEth: grant.maxFeeEth, active: !active })}>
                  {active ? 'Pause' : 'Resume'}
                </button>
                <button aria-label="Edit sponsorship" data-tooltip="Edit sponsorship" aria-haspopup="dialog"
                  onClick={() => setEditor(grant)}><Pencil size={14} /></button>
              </div>
            </section>
          )
        })}
      </section>
      <section>
        <div className="sponsor-heading"><h3>Fees paid for others</h3></div>
        <div className="portfolio-panel sponsor-list">
          {!demo.sponsoredFees.length && <p>No sponsored fees yet.</p>}
          {demo.sponsoredFees.slice(0, 10).map(({ name, time, cost, address, eth }, index) => (
            <div className="sponsor-fee" key={address + time + index}>
              <strong>{name}</strong>
              <time dateTime={new Date(time).toISOString()}>{feeTime.format(time)}</time>
              <span className="sponsor-paid">{units(eth)} ETH<small>{usd(cost)}</small></span>
            </div>
          ))}
        </div>
      </section>
      {demo.sponsorshipChanges.length > 0 && <section>
        <div className="sponsor-heading"><h3>Sponsorship history</h3></div>
        <ChangeLog changes={demo.sponsorshipChanges} name="Sponsorship history" empty="" icon={ShieldCheck} />
      </section>}
      {editor && <GrantDialog demo={demo} grant={editor === 'new' ? undefined : editor} close={() => setEditor(undefined)} />}
    </section>
  )
}
