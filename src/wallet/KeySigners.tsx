import { useEffect, useRef, useState } from 'react'
import { Fingerprint, Plus, Usb, Minus, X, Users, LockKeyhole, UserRound, Pencil } from 'lucide-react'
import { openDialog } from '../openDialog'
import Draft from './Draft'
import { accountInfo } from './accounts'
import { accountName, usd } from './wallet-data'
import AccountMark, { shortAccount, type Demo } from './AccountMark'
import { builtInSigners, type AgentAccess, type Signer } from './useAgentAccess'

function AddSigner({ access, close }: { access: AgentAccess; close: () => void }) {
  const [name, setName] = useState('')
  const [type, setType] = useState<Signer['type']>('Passkey')
  const duplicate = [...access.signers.keys()].some(existing => existing.toLowerCase() === name.trim().toLowerCase())
  return (
    <form className="access-row key-signer-form" onSubmit={event => {
      event.preventDefault()
      if (!name.trim() || duplicate) return
      access.changeSigner({ name: name.trim(), type }, 'Added')
      close()
    }}>
      <div role="group" aria-label="Signer type">
        {(['Passkey', 'Hardware wallet'] as const).map(option =>
          <button type="button" key={option} aria-pressed={type === option} onClick={() => setType(option)}>{option}</button>)}
      </div>
      <label>
        Signer name
        <input autoFocus required maxLength={32} value={name} onChange={e => setName(e.target.value)}
          placeholder={type === 'Passkey' ? 'iPhone' : 'Backup Ledger'} />
        {duplicate && <small>Choose a different name.</small>}
      </label>
      <div className="access-actions">
        <button type="button" onClick={close}>Cancel</button>
        <button className="access-save" disabled={duplicate || !name.trim()}>Add demo signer</button>
      </div>
    </form>
  )
}

type Edit = 'rules' | 'guardians'

function EditPolicy({ demo, mode, close }: { demo: Demo; mode: Edit; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => openDialog(ref.current), [])
  const [guardians, setGuardians] = useState(demo.guardians)
  const [threshold, setThreshold] = useState(String(demo.threshold))
  const names = guardians.map(name => name.trim())
  const filled = names.filter(Boolean)
  const duplicate = new Set(filled.map(name => name.toLowerCase())).size < filled.length
  const rules = mode === 'rules'
  const valid = rules
    ? /^\d+$/.test(threshold) && Number(threshold) >= 1 && Number(threshold) <= 1_000_000
    : !duplicate && names.every(Boolean)
  return (
    <dialog className="wallet-action key-policy-editor" ref={ref} aria-labelledby="edit-policy-title"
      onClose={close} onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
      <form onSubmit={e => {
        e.preventDefault()
        if (!valid) return
        if (rules && Number(threshold) !== demo.threshold) demo.setThreshold(Number(threshold))
        if (!rules && names.some((name, i) => name !== demo.guardians[i])) demo.setGuardians(names)
        ref.current?.close()
      }}>
        <header>
          <h2 id="edit-policy-title">{rules ? 'Approval rules' : 'Recovery guardians'}</h2>
          <Draft topic="policy" />
          <button type="button" className="icon" aria-label="Close" onClick={() => ref.current?.close()}><X /></button>
        </header>
        {rules ? (
          <>
            <label className="wa-field">
              Two signers from (USD)
              <input inputMode="numeric" maxLength={7} value={threshold} onChange={e => setThreshold(e.target.value)} />
            </label>
            {!valid && <div role="alert" className="wa-error">Enter a whole dollar amount from $1 to $1,000,000.</div>}
            <small>Changes reset pending approvals under this policy.</small>
          </>
        ) : (
          <>
            <small>Two guardians can help you replace a lost signer. They see the recovery request without seeing your balances.</small>
            {guardians.map((name, index) => (
              <label className="wa-field" key={index}>
                Guardian {index + 1}
                <input autoComplete="off" value={name} required maxLength={32}
                  onChange={e => setGuardians(guardians.map((old, i) => i === index ? e.target.value : old))} />
              </label>
            ))}
            {duplicate && <div role="alert" className="wa-error">Choose three different guardians.</div>}
          </>
        )}
        <button className="btn wa-submit" disabled={!valid}>{rules ? 'Save rules' : 'Save guardians'}</button>
      </form>
    </dialog>
  )
}

function Signers({ access }: { access: AgentAccess }) {
  const [adding, setAdding] = useState(false)
  return (
    <section aria-label={accountName + ' signers'}>
      <div className="policy-label">
        <h3>Signers</h3>
        {!adding && <button onClick={() => setAdding(true)}><Plus size={14} />Add signer</button>}
      </div>
      {[...access.signers.values()].map(signer => {
        const Icon = signer.type === 'Passkey' ? Fingerprint : Usb
        return (
          <div className="key-signer" key={signer.name}>
            <Icon size={16} />
            <span>{signer.name}</span>
            <small>{signer.type}</small>
            {!builtInSigners.some(item => item.name === signer.name) &&
              <button className="access-icon" aria-label={'Remove ' + signer.name} data-tooltip="Remove demo signer"
                onClick={() => access.changeSigner(signer, 'Removed')}><Minus /></button>}
          </div>
        )
      })}
      {adding && <AddSigner access={access} close={() => setAdding(false)} />}
    </section>
  )
}

export function AccountKeys({ demo }: { demo: Demo }) {
  return (
    <section className="key-section">
      <h2>Account keys</h2>
      <div className="key-accounts">
        <div className="portfolio-panel key-signers">
          <div className="key-policy-grid">
            <Signers access={demo.access} />
            <section>
              <div className="policy-label"><h3>Original key</h3><small>{accountName}</small></div>
              <div className="key-signer">
                <span>Ethereum</span><small>Permanently retired</small><Draft topic="delegation" />
              </div>
              <div className="key-signer"><span>Base</span><small>Active</small></div>
            </section>
          </div>
        </div>
      </div>
    </section>
  )
}

function Protected({ demo }: { demo: Demo }) {
  return (
    <section>
      <div className="policy-label"><h3>Protected addresses</h3></div>
      <div className="key-signer">
        <AccountMark id="personal" />
        <span>{accountName}<small>{shortAccount(accountInfo.personal.address)}</small></span>
        <small>Ethereum · Base</small>
      </div>
      <div className="key-signer">
        <AccountMark id="meridian" />
        <span>Meridian Predict<small>{shortAccount(accountInfo.meridian.address)} · {demo.linked ? 'Protected' : 'Independent'}</small></span>
        <button className="wallet-switch" role="switch" aria-label="Protect Meridian Predict"
          aria-checked={demo.linked} onClick={() => demo.setLinked(!demo.linked)} />
      </div>
      <div className="key-signer">
        <LockKeyhole size={16} />
        <span>Private balances</span>
        <small>{demo.privateNotes.length} notes</small>
      </div>
    </section>
  )
}

function AccountPolicy({ demo }: { demo: Demo }) {
  const [editing, edit] = useState<Edit>()
  const threshold = usd(demo.threshold).replace(/\.00$/, '')
  return (
    <section className="portfolio-panel key-signers">
      <header>
        <AccountMark id="personal" />
        <h3>Your policy</h3>
        <Draft topic="policy" />
        <label className="key-private-toggle">
          <span>Private</span>
          <button className="wallet-switch" role="switch" aria-label="Private policy" aria-checked={demo.privatePolicy}
            onClick={() => demo.setPrivatePolicy(!demo.privatePolicy)} />
        </label>
      </header>
      <small className="policy-summary">{demo.privatePolicy
        ? 'The same signers and recovery rules cover all protected addresses and private notes.'
        : 'Private policy off. Any one signer can approve a transfer from ' + accountName + '. Meridian Predict is independent.'}</small>
      {demo.privatePolicy && (
        <div className="key-policy-grid">
          <div>
            <section>
              <div className="policy-label">
                <h3>Approval rules</h3>
                <button onClick={() => edit('rules')} aria-label="Edit rules"><Pencil size={13} />Edit</button>
              </div>
              <div className="key-signer"><span>Below {threshold}</span><small>Any signer</small></div>
              <div className="key-signer"><span>{threshold} and up</span><small>Two signers</small></div>
              <small className="policy-summary">Changing the rules resets pending approvals.</small>
            </section>
            <section>
              <div className="policy-label">
                <h3>Recovery</h3>
                <button onClick={() => edit('guardians')} aria-label="Manage guardians">Manage</button>
              </div>
              <div className="key-signer">
                <Users size={16} />
                <span>2 of 3 guardians<small>{demo.guardians.join(' · ')}</small></span>
              </div>
            </section>
          </div>
          <Protected demo={demo} />
        </div>
      )}
      {editing && <EditPolicy mode={editing} demo={demo} close={() => edit(undefined)} />}
    </section>
  )
}

export default function CurrentPolicy({ demo }: { demo: Demo }) {
  const safe = accountInfo.treasury
  return (
    <div className="key-accounts">
      <AccountPolicy demo={demo} />
      <section className="portfolio-panel key-signers key-shared" aria-label="Treasury signers">
        <header>
          <AccountMark id="treasury" />
          <h3>{safe.name}<small>{shortAccount(safe.address)} · 2 of 3 signatures required</small></h3>
        </header>
        <div className="key-owners">
          {['You', 'Alice', 'Bob'].map(name => (
            <span key={name}><UserRound size={15} />{name}</span>
          ))}
        </div>
      </section>
    </div>
  )
}
