import AddressPolicy, { PolicyDialog, PolicyId, policyIcons } from './AddressPolicy'
import { useActiveTab } from '../DetailTabs'
import { useSlidingHighlight } from '../useSlidingHighlight'
import { formatThreshold, matchesPolicy, personalOptions, policyChoice, validPolicyId } from './address-policies'
import { useEffect, useRef, useState } from 'react'
import { X, Users, LockKeyhole, UserRound, Pencil } from 'lucide-react'
import { openDialog } from '../openDialog'
import { ownerOnlyImplementation, policyRequirements } from './policy-compatibility'
import Draft from './Draft'
import { targetAccount } from './implementations'
import { accountInfo } from './accounts'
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
            <small>This demo shares the threshold across networks using Escalating. Changing it resets their pending approvals.</small>
          </>
        ) : (
          <>
            <small>Two guardians can help replace a lost signer. A public recovery can reveal which account they protect.</small>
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

type Network = Exclude<Demo['implementationTarget'], 'treasury'>
type Choice = typeof personalOptions[number]

export function usePolicySelection(demo: Demo, showNotes: boolean) {
  const target = demo.implementationTarget
  const [preview, choose] = useState<Choice | undefined>(showNotes && target === 'personal' ? 'Escalating' : undefined)
  const choice = preview ?? policyChoice(demo.assignments[target])
  return { target, choice, choose }
}

type Selection = ReturnType<typeof usePolicySelection>

function Assignments({ demo, choice, customId, target }: {
  demo: Demo; choice: Choice; customId: string; target: Network
}) {
  const [confirm, setConfirm] = useState(false)
  const custom = choice === 'Custom'
  const id = targetAccount(target)
  const current = demo.assignments[target]
  const assigned = matchesPolicy(current, choice, customId)
  return (
    <section>
      <div className="policy-label"><h3>Addresses</h3></div>
      <div className="key-signer policy-target">
        <AccountMark id={id} />
        <span>{accountInfo[id].name}<small>{shortAccount(accountInfo[id].address)}</small></span>
        {assigned ? <small>Assigned</small> : (
          <button className="access-stage" disabled={custom ? !validPolicyId(customId) : choice !== 'Default Policy' && ownerOnlyImplementation(demo.implementations[target])}
            aria-label={'Assign to ' + accountInfo[id].name} onClick={() => setConfirm(true)}>Assign</button>
        )}
      </div>
      {confirm && <PolicyDialog demo={demo} target={target} close={() => setConfirm(false)}
        initial={custom ? { preset: current.preset, customId } : { preset: choice }} />}
    </section>
  )
}

function PolicyTabs({ choice, choose, threshold }: { choice: Choice; choose: (name: Choice) => void; threshold: string }) {
  const rail = useSlidingHighlight<HTMLDivElement>(choice)
  const selected = useActiveTab(choice)
  const summaries = {
    'Default Policy': 'Owner only',
    Escalating: '2 signers at ' + threshold + '+',
    Vault: 'Always two signers',
    Custom: 'Use a policy ID',
  }
  return (
    <div ref={rail} className="security-picker sliding-highlight" role="group" aria-label="Choose policy">
      {personalOptions.map(name => {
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

function AccountPolicy({ demo, target, choice, choose }: {
  demo: Demo; target: Network; choice: Choice; choose: (name: Choice) => void
}) {
  const [editing, edit] = useState<Edit>()
  const saved = demo.assignments[target]
  const [raw, setRaw] = useState(saved.customId ?? '')
  const threshold = formatThreshold(demo.threshold)
  const custom = choice === 'Custom'
  const escalating = choice === 'Escalating'
  const wallet = demo.implementations[target]
  const requirements = custom ? [] : policyRequirements(wallet, choice)
  const recovery = wallet.extensions.includes('Social recovery')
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
                  {escalating && <button onClick={() => edit('rules')} aria-label="Edit rules"><Pencil size={13} />Edit</button>}
                </div>
                {escalating ? <>
                  <div className="key-signer"><span>Below {threshold}</span><small>Any signer</small></div>
                  <div className="key-signer"><span>{threshold} and up</span><small>Two signers</small></div>
                </> : <div className="key-signer"><span>All transfers</span><small>{choice === 'Vault' ? 'Two signers' : 'Owner signature'}</small></div>}
                {requirements.length > 0 && <small className="policy-summary">{requirements.join(' ')}</small>}
              </section>
            )}
            {escalating && !ownerOnlyImplementation(wallet) && <section>
              <div className="policy-label">
                <h3>Recovery</h3>
                {recovery && <button onClick={() => edit('guardians')} aria-label="Manage guardians">Manage</button>}
              </div>
              {recovery ? <div className="key-signer">
                <Users size={16} />
                <span>2 of 3 guardians<small>{demo.guardians.join(' · ')}</small></span>
              </div> : <small className="policy-summary">{wallet.name === 'Safe' || wallet.name === 'Kernel'
                ? 'Enable Social recovery in Extensions to configure guardians.'
                : 'A compatible recovery module is required.'}</small>}
            </section>}
          </div>
          <div>
            <Assignments demo={demo} target={target} choice={choice} customId={raw.trim().toLowerCase()} />
            {target === 'personal' && escalating && <section>
              <div className="policy-label"><h3>Private notes</h3><Draft topic="notes" /></div>
              <div className="key-signer">
                <LockKeyhole size={16} />
                <span>Use Escalating for spending<small>{demo.privateNotes.length} USDC notes on Ethereum</small></span>
                <button className="wallet-switch" role="switch" aria-label="Protect private balances with Escalating"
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
  const { target, choice, choose } = selection
  if (target !== 'treasury' && choice !== '2 of 3') {
    return <div className="key-accounts">
      <AccountPolicy demo={demo} target={target} choice={choice} choose={choose} />
    </div>
  }
  const safe = accountInfo.treasury
  return (
    <div className="key-accounts">
      <section id="treasury-policy" tabIndex={-1} className="portfolio-panel key-signers key-shared" aria-label="Treasury signers">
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
