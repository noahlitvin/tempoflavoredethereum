import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Fingerprint, Hash, ShieldCheck, Users, Vault, X } from 'lucide-react'
import { Link, useMatch } from 'react-router-dom'
import { openDialog } from '../openDialog'
import AccountMark, { shortAccount, type Demo } from './AccountMark'
import { implementationName, targetAccount, targetChain, type Implementation, type Target } from './implementations'
import { ownerOnlyImplementation, policyRequirements } from './policy-compatibility'
import PolicyCompatibility from './PolicyCompatibility'
import { matchesPolicy, personalOptions, policyChoice, policyDescriptions, validPolicyId, type Assignment, type PolicyOption, type Preset } from './address-policies'
import { accountInfo } from './accounts'
import Draft from './Draft'
import type { AccountId } from './wallet-data'
import './implementation.css'

export const policyIcons = { 'Default Policy': Fingerprint, Escalating: ShieldCheck, Vault, '2 of 3': Users, Custom: Hash }
type Props = { demo: Demo; id: AccountId }

function PolicyPicker({ demo, treasury, choice, choose, choosing, showOptions }: {
  demo: Demo
  treasury?: boolean
  choice: PolicyOption
  choose: (value: PolicyOption) => void
  choosing: boolean
  showOptions: (open: boolean) => void
}) {
  const options: readonly PolicyOption[] = treasury ? ['2 of 3', 'Custom'] : personalOptions
  const descriptions = policyDescriptions(demo.threshold)
  function label(name: PolicyOption) {
    const Icon = policyIcons[name]
    return <><Icon /><span>{name}<small>{descriptions[name]}</small></span></>
  }
  return (
    <div className="implementation-options">
      <button aria-label="Change policy" aria-expanded={choosing} onClick={() => showOptions(!choosing)}>
        {choosing ? <span>Choose policy</span> : label(choice)}
        <ChevronDown size={16} />
      </button>
      {choosing && options.map(name => (
        <button key={name} aria-pressed={choice === name} onClick={() => { choose(name); showOptions(false) }}>
          {label(name)}{choice === name && <Check size={15} />}
        </button>
      ))}
    </div>
  )
}

export function PolicyId({ raw, setRaw, preset, target, implementation }: {
  raw: string; setRaw: (raw: string) => void; preset: Preset; target: Target; implementation: Implementation
}) {
  const title = useId()
  const valid = validPolicyId(raw.trim())
  return <>
    <label className="wa-field">
      Policy ID
      <input value={raw} onChange={event => setRaw(event.target.value)} autoComplete="off" spellCheck={false}
        placeholder="0x…" aria-invalid={!!raw && !valid} aria-describedby={title + '-warning ' + title + '-hint'} />
    </label>
    {raw && !valid && <div role="alert" className="wa-error">Use 0x followed by exactly 64 hexadecimal digits.</div>}
    <PolicyCompatibility id={title + '-warning'} implementation={implementation} target={target} />
    <p id={title + '-hint'}>Use a demo ID only. Never enter a private key. This preview checks only the ID format and keeps the {preset} rules.</p>
  </>
}

export function PolicyDialog({ demo, target, initial, close }: { demo: Demo; target: Target; initial?: Assignment; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const title = useId()
  const security = useMatch('/terminal/security')
  useEffect(() => openDialog(ref.current), [])
  const id = targetAccount(target)
  const saved = demo.assignments[target]
  const draft = initial ?? saved
  const [choice, choose] = useState(policyChoice(draft))
  const [choosing, showOptions] = useState(false)
  const [raw, setRaw] = useState(draft.customId ?? '')
  const customId = raw.trim().toLowerCase()
  const custom = choice === 'Custom'
  const implementation = demo.implementations[target]
  const valid = custom ? validPolicyId(customId) : choice === 'Default Policy' || !ownerOnlyImplementation(implementation)
  const requirements = custom ? [] : policyRequirements(implementation, choice)
  const changed = !matchesPolicy(saved, choice, customId)
  const address = accountInfo[id]
  return (
    <dialog className="wallet-action implementation address-policy" ref={ref} aria-labelledby={title} onClose={close}
      onClick={e => { if (e.target === e.currentTarget) ref.current?.close() }}>
      <div className="implementation-body">
        <header>
          <h2 id={title}>Approval policy</h2>
          <Draft topic="policy" />
          <button className="icon" aria-label="Close" onClick={() => ref.current?.close()}><X size={18} /></button>
        </header>
        <div className="implementation-account">
          <AccountMark id={id} />
          <div>{address.name}<small>{shortAccount(address.address)} · {implementationName(demo.implementations[target].name)} · {targetChain(target)}</small></div>
        </div>
        <PolicyPicker demo={demo} treasury={id === 'treasury'} choice={choice} choose={choose}
          choosing={choosing} showOptions={showOptions} />
        {!choosing && custom && <PolicyId raw={raw} setRaw={setRaw} preset={saved.preset} target={target} implementation={demo.implementations[target]} />}
        {!choosing && requirements.length > 0 && <p>{requirements.join(' ')}</p>}
        {!choosing && !custom && <p>{id === 'treasury'
          ? 'Changing this shared policy requires approval from the Safe owners.'
          : changed && choice !== saved.preset
            ? 'This resets pending approvals for ' + address.name + ' on ' + targetChain(target) + ' only.'
            : 'This preview applies to the selected address and network.'}</p>}
        {!choosing && changed && (
          <div className="implementation-apply">
            <button className="wa-submit" disabled={!valid} onClick={() => {
              demo.assignPolicy(target, choice === 'Custom' ? { preset: saved.preset, customId } : { preset: choice })
              ref.current?.close()
            }}>Apply policy</button>
          </div>
        )}
        {!security && !choosing && !changed && <Link to="/terminal/security#account-policy">Manage policies <ChevronRight size={15} /></Link>}
      </div>
    </dialog>
  )
}

export default function AddressPolicy({ demo, id }: Props) {
  const [open, setOpen] = useState(false)
  const target = id === 'personal' ? demo.personalTarget : id
  const name = policyChoice(demo.assignments[target])
  const Icon = policyIcons[name]
  return <>
    <button className="implementation-open policy-open" aria-haspopup="dialog"
      aria-description={'Approval policy for ' + accountInfo[id].name} onClick={() => setOpen(true)}>
      <Icon /><span>{name}</span><ChevronDown size={14} />
    </button>
    {open && <PolicyDialog demo={demo} target={target} close={() => setOpen(false)} />}
  </>
}
