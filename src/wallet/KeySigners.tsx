import AddressPolicy, { PolicyDialog, PolicyId, policyIcons, type Option } from './AddressPolicy'
import { useActiveTab } from '../DetailTabs'
import { useSlidingHighlight } from '../useSlidingHighlight'
import { policyChains, personalPresets, usesPrivatePolicy, validPolicyId } from './address-policies'
import { useEffect, useRef, useState } from 'react'
import { X, Users, LockKeyhole, UserRound, Pencil, ChevronDown } from 'lucide-react'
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
            <small>Changes reset pending approvals on every chain using this policy.</small>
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

const networks = ['personal', 'base', 'meridian'] as const
type Network = typeof networks[number]

export function usePolicySelection(demo: Demo, treasury: boolean) {
  const [target, setTarget] = useState<Network>(() => {
    if (treasury || demo.accountId === 'treasury') return 'personal'
    if (demo.accountId === 'meridian') return 'meridian'
    return demo.showBaseImplementation ? 'base' : 'personal'
  })
  const [preview, choose] = useState<Choice>()
  const saved = demo.assignments[target]
  const assigned: Choice = saved.customId ? 'Custom' : saved.preset === '2 of 3' ? 'Default Policy' : saved.preset
  function select(network: Network) {
    setTarget(network)
    choose(undefined)
  }
  return { target, select, choice: preview ?? assigned, choose }
}

type Selection = ReturnType<typeof usePolicySelection>

export function PolicyNetwork({ target, select, choice }: Selection) {
  return (
    <div className="policy-context">
      {usesPrivatePolicy(choice) && <Draft topic="privatePolicy" />}
      <label className="policy-network">
        {policyChains[target]}<ChevronDown size={14} />
        <select aria-label="Policy network" value={target} onChange={e => select(e.target.value as Network)}>
          {networks.map(id => <option key={id} value={id}>{policyChains[id]}</option>)}
        </select>
      </label>
    </div>
  )
}

function Assignments({ demo, choice, customId, target }: {
  demo: Demo; choice: Option; customId: string; target: Network
}) {
  const [confirm, setConfirm] = useState(false)
  const custom = choice === 'Custom'
  const id = target === 'base' ? 'personal' : target
  const current = demo.assignments[target]
  const assigned = custom ? current.customId === customId : !current.customId && current.preset === choice
  return (
    <section>
      <div className="policy-label"><h3>Addresses</h3></div>
      <div className="key-signer policy-target">
        <AccountMark id={id} />
        <span>{accountInfo[id].name}<small>{shortAccount(accountInfo[id].address)}</small></span>
        {assigned ? <small>Assigned</small> : (
          <button className="access-stage" disabled={custom && !validPolicyId(customId)}
            aria-label={'Assign to ' + accountInfo[id].name} onClick={() => setConfirm(true)}>Assign</button>
        )}
      </div>
      {confirm && <PolicyDialog demo={demo} target={target} close={() => setConfirm(false)}
        initial={custom ? { preset: current.preset, customId } : { preset: choice }} />}
    </section>
  )
}

const options = [...personalPresets, 'Custom'] as const
type Choice = typeof options[number]

function PolicyTabs({ choice, choose, threshold }: { choice: Choice; choose: (name: Choice) => void; threshold: string }) {
  const rail = useSlidingHighlight<HTMLDivElement>(choice)
  const selected = useActiveTab(choice)
  const summaries = {
    'Default Policy': '2 signers at ' + threshold + '+',
    Vault: 'Always two signers',
    'Single signer': 'One approval',
    Custom: 'Use a policy ID',
  }
  return (
    <div ref={rail} className="security-picker sliding-highlight" role="group" aria-label="Choose policy">
      {options.map(name => {
        const active = name === choice
        const Icon = policyIcons[name]
        return (
          <button key={name} ref={active ? selected : null} className={active ? 'active' : undefined}
            aria-pressed={active} aria-label={name} onClick={() => choose(name)}>
            <Icon size={19} strokeWidth={1.6} />
            <span>{name}<small>{summaries[name]}</small></span>
          </button>
        )
      })}
    </div>
  )
}

type PolicyProps = { demo: Demo; selection: Selection }

function AccountPolicy({ demo, selection: { target, choice, choose } }: PolicyProps) {
  const [editing, edit] = useState<Edit>()
  const saved = demo.assignments[target]
  const [raw, setRaw] = useState(saved.customId ?? '')
  const threshold = usd(demo.threshold).replace(/\.00$/, '')
  const custom = choice === 'Custom'
  const standard = choice === 'Default Policy'
  return (
    <>
      <PolicyTabs choice={choice} choose={choose} threshold={threshold} />
      <section className="portfolio-panel key-signers">
        <div className="key-policy-grid">
          <div>
            {custom ? <div className="implementation security-policy-id">
              <PolicyId raw={raw} setRaw={setRaw} preset={saved.preset} target={target} implementation={demo.implementations[target]} />
            </div> : (
              <section>
                <div className="policy-label">
                  <h3>Approval rules</h3>
                  {standard && <button onClick={() => edit('rules')} aria-label="Edit rules"><Pencil size={13} />Edit</button>}
                </div>
                {standard ? <>
                  <div className="key-signer"><span>Below {threshold}</span><small>Any signer</small></div>
                  <div className="key-signer"><span>{threshold} and up</span><small>Two signers</small></div>
                  <small className="policy-summary">These rules apply across chains using Default Policy.</small>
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
          <div>
            <Assignments demo={demo} target={target} choice={choice} customId={raw.trim().toLowerCase()} />
            {target === 'personal' && standard && <section>
              <div className="policy-label"><h3>Private notes</h3></div>
              <div className="key-signer">
                <LockKeyhole size={16} />
                <span>Use Default Policy for spending<small>{demo.privateNotes.length} USDC notes on Ethereum</small></span>
                <button className="wallet-switch" role="switch" aria-label="Protect private balances with Default Policy"
                  aria-checked={demo.protectNotes} onClick={() => demo.setProtectNotes(!demo.protectNotes)} />
              </div>
            </section>}
          </div>
        </div>
      </section>
      {editing && <EditPolicy mode={editing} demo={demo} close={() => edit(undefined)} />}
    </>
  )
}

export default function CurrentPolicy({ demo, selection }: PolicyProps) {
  const { target } = selection
  const safe = accountInfo.treasury
  return (
    <div className="key-accounts">
      <AccountPolicy key={target} demo={demo} selection={selection} />
      {target === 'personal' && <section id="treasury-policy" tabIndex={-1} className="portfolio-panel key-signers key-shared" aria-label="Treasury signers">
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
      </section>}
    </div>
  )
}
