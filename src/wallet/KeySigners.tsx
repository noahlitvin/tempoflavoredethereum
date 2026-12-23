import AddressPolicy, { PolicyDialog, PolicyId, PolicyPicker, type Option } from './AddressPolicy'
import { usesPrivatePolicy, validPolicyId } from './address-policies'
import { useEffect, useRef, useState } from 'react'
import { X, Users, LockKeyhole, UserRound, Pencil } from 'lucide-react'
import { openDialog } from '../openDialog'
import Draft from './Draft'
import { accountInfo } from './accounts'
import { usd } from './wallet-data'
import AccountMark, { shortAccount, type Demo } from './AccountMark'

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

function Assignments({ demo, choice, customId }: { demo: Demo; choice: Option; customId: string }) {
  const [target, select] = useState<'personal' | 'meridian'>()
  const custom = choice === 'Custom'
  return (
    <section>
      <div className="policy-label"><h3>Addresses</h3></div>
      {(['personal', 'meridian'] as const).map(id => {
        const current = demo.assignments[id]
        const assigned = custom ? current.customId === customId : !current.customId && current.preset === choice
        return (
          <div key={id} className="key-signer policy-target">
            <AccountMark id={id} />
            <span>{accountInfo[id].name}<small>{shortAccount(accountInfo[id].address)}</small></span>
            {assigned ? <small>Assigned</small> : (
              <button className="access-stage" disabled={custom && !validPolicyId(customId)}
                aria-label={'Assign to ' + accountInfo[id].name} onClick={() => select(id)}>Assign</button>
            )}
          </div>
        )
      })}
      {choice === 'Default Policy' && <div className="key-signer">
        <LockKeyhole size={16} />
        <span>Private balances<small>{demo.privateNotes.length} notes</small></span>
        <button className="wallet-switch" role="switch" aria-label="Protect private balances with Default Policy"
          aria-checked={demo.protectNotes} onClick={() => demo.setProtectNotes(!demo.protectNotes)} />
      </div>}
      {target && <PolicyDialog demo={demo} id={target} close={() => select(undefined)}
        initial={choice === 'Custom' ? { preset: demo.assignments[target].preset, customId } : { preset: choice }} />}
    </section>
  )
}

function AccountPolicy({ demo }: { demo: Demo }) {
  const [editing, edit] = useState<Edit>()
  const [choice, choose] = useState<Option>('Default Policy')
  const [choosing, showOptions] = useState(false)
  const [raw, setRaw] = useState(demo.assignments.personal.customId ?? demo.assignments.meridian.customId ?? '')
  const threshold = usd(demo.threshold).replace(/\.00$/, '')
  const custom = choice === 'Custom'
  const standard = choice === 'Default Policy'
  return (
    <section className="portfolio-panel key-signers">
      <div className="security-picker">
        <PolicyPicker demo={demo} choice={choice} choose={choose} choosing={choosing} showOptions={showOptions} />
        {!choosing && usesPrivatePolicy(choice) && <Draft topic="privatePolicy" />}
      </div>
      {!choosing && <div className="key-policy-grid">
        <div>
          {custom ? <div className="implementation security-policy-id">
            <PolicyId raw={raw} setRaw={setRaw} />
          </div> : (
            <section>
              <div className="policy-label">
                <h3>Approval rules</h3>
                {standard && <button onClick={() => edit('rules')} aria-label="Edit rules"><Pencil size={13} />Edit</button>}
              </div>
              {standard ? <>
                <div className="key-signer"><span>Below {threshold}</span><small>Any signer</small></div>
                <div className="key-signer"><span>{threshold} and up</span><small>Two signers</small></div>
                <small className="policy-summary">Changing the rules resets pending approvals.</small>
              </> : <div className="key-signer"><span>All transfers</span><small>{choice === 'Vault' ? 'Two signers' : 'Any signer'}</small></div>}
            </section>
          )}
          {standard && <section>
            <div className="policy-label">
              <h3>Recovery</h3>
              <button onClick={() => edit('guardians')} aria-label="Manage guardians">Manage</button>
            </div>
            <div className="key-signer">
              <Users size={16} />
              <span>2 of 3 guardians<small>{demo.guardians.join(' · ')}</small></span>
            </div>
          </section>}
        </div>
        <Assignments demo={demo} choice={choice} customId={raw.trim().toLowerCase()} />
      </div>}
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
          <h3>{safe.name}<small>{shortAccount(safe.address)}</small></h3>
          <AddressPolicy demo={demo} id="treasury" />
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
