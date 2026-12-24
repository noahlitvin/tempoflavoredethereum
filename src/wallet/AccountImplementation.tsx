import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronRight, CodeXml, KeyRound, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useActiveTab } from '../DetailTabs'
import { useSlidingHighlight } from '../useSlidingHighlight'
import { openDialog } from '../openDialog'
import { shortAccount, type Account, type Demo } from './AccountMark'
import Draft from './Draft'
import { policyChoice } from './address-policies'
import { policyIcons } from './AddressPolicy'
import { ownerOnlyImplementation, policyRequirements } from './policy-compatibility'
import PolicyCompatibility from './PolicyCompatibility'
import { choices, implementationName, targetAccount, targetChain, type Implementation, type Target } from './implementations'
import ImplementationNetwork from './ImplementationNetwork'
import './implementation.css'
import './key-authority.css'

const icons = {
  Default: <KeyRound />, Custom: <CodeXml />,
  Kernel: <img className="kernel-mark" src="/brand/zerodev.svg" alt="" />,
  Safe: <img src="/brand/safe.png" alt="" />,
  'MetaMask DeleGator': <img src="/brand/wallets/metamask.png" alt="" />,
  Ambire: <img src="/brand/wallets/ambire.png" alt="" />,
}

function ImplementationTabs({ name, choose }: {
  name: Implementation['name']; choose: (name: Implementation['name']) => void
}) {
  const rail = useSlidingHighlight<HTMLDivElement>(name)
  const selected = useActiveTab(name)
  return (
    <div ref={rail} className="security-picker sliding-highlight" role="group" aria-label="Choose implementation">
      {choices.map(item => {
        const active = item === name
        return (
          <button key={item} ref={active ? selected : null} className={active ? 'active' : undefined}
            aria-pressed={active} aria-label={implementationName(item)} onClick={() => choose(item)}>
            {icons[item]}{implementationName(item)}
          </button>
        )
      })}
    </div>
  )
}

function Delegation({ draft, retiring, toggleRetirement, exit }: {
  draft: Implementation; retiring: boolean; toggleRetirement: () => void; exit: () => void
}) {
  const isDefault = draft.name === 'Default'
  const retired = draft.authority === 'retired'
  const delegation = retired
    ? (isDefault ? 'Ethereum Default' : 'Wallet-controlled')
    : (isDefault ? 'None' : 'EIP-7702')
  const topic = isDefault ? 'defaultAccount' : 'delegation'
  return <>
    <div className="wa-field">
      <div className="wa-row">Delegation
        <span className="authority-mode">
          {delegation}
          <Draft topic={retired ? topic : 'currentDelegation'} />
        </span>
      </div>
      <div className="wa-row">Original key<span>{retired ? 'Permanently retired' : 'Active'}</span></div>
    </div>
    {draft.name === 'MetaMask DeleGator'
      ? <p>This stateless DeleGator verifies signatures with the original key. Retiring it could lock you out.</p>
      : retired
      ? <p>{isDefault
        ? 'Under this draft, one configured key approves transactions and wallet changes. Losing it can lock you out. The original key stays retired.'
        : 'Wallet code controls recovery and switching. This preview assumes it allows a return to Default Account with a replacement key. Ethereum cannot guarantee that exit.'}</p>
      : <p>{isDefault
        ? 'The original key signs directly. Losing it can lock you out.'
        : 'The original key can bypass wallet rules, spend directly or remove delegation. The address and balances stay the same.'}</p>}
    <div className="authority-actions">
      {!isDefault && <button onClick={exit}>{retired ? 'Preview return to Default Account' : 'Remove delegation'}</button>}
      {!retired && <button onClick={toggleRetirement} aria-label="Preview retirement">Preview retirement <span>Hegotá draft</span></button>}
      {retiring && <button onClick={toggleRetirement}>Cancel retirement</button>}
    </div>
  </>
}

function BuiltInFeatures({ name }: { name: 'Ambire' | 'MetaMask DeleGator' }) {
  const features = [
    'Transaction batching',
    name === 'Ambire' ? 'Additional signing keys' : 'Scoped permissions',
    'Contract signatures (ERC-1271)',
  ]
  return (
    <section className="implementation-features" aria-label="Built in">
      <div className="policy-label"><h3>Built in</h3></div>
      <ul>
        {features.map(feature => <li key={feature}>{feature}<Check size={15} aria-hidden="true" /></li>)}
      </ul>
      <div className="policy-label"><h3>Extensions</h3><small>None in this preview</small></div>
    </section>
  )
}

function Editor({ demo, target, close, children }: {
  demo: Demo; target: Target; close?: () => void; children?: ReactNode
}) {
  const saved = demo.implementations[target]
  const [draft, update] = useState(saved)
  const [confirmed, setConfirmed] = useState(false)
  const { name, extensions, address = '' } = draft
  const personal = targetAccount(target) === 'personal'
  const available = name === 'Kernel' ? ['Session keys', 'Passkeys', 'Social recovery']
    : name === 'Safe' ? ['Spending limits', 'Recurring payments', 'Social recovery'] : []
  const { preset } = demo.assignments[target]
  const blocked = ownerOnlyImplementation(draft) && preset !== 'Default Policy'
  const requirements = policyRequirements(draft, preset)
  const valid = name !== 'Custom' || (/^0x[0-9a-f]{40}$/i.test(address) && !/^0x0{40}$/i.test(address))
  const retiring = saved.authority === 'original' && draft.authority === 'retired'
  const switching = saved.name !== name || saved.address !== draft.address || retiring
  const changed = switching ||
    extensions.length !== saved.extensions.length || extensions.some(item => !saved.extensions.includes(item))

  function choose(item: Implementation['name']) {
    if (item === name) return
    setConfirmed(false)
    const next = item === saved.name ? saved : { name: item, extensions: [] }
    update({ ...next, authority: draft.authority })
  }

  const configuration = (
    <div className="implementation-configuration">
      {personal ? <>
        {name === 'Custom' && <label className="wa-field">
          Implementation address
          <input autoComplete="off" spellCheck={false} placeholder="0x…" value={address}
            onChange={e => update({ ...draft, address: e.target.value.trim() })} />
          {address && !valid && <small>Enter a nonzero address with 40 hexadecimal digits after 0x.</small>}
        </label>}
        <Delegation draft={draft} retiring={retiring} exit={() => choose('Default')} toggleRetirement={() => {
          setConfirmed(false)
          update({ ...draft, authority: retiring ? 'original' : 'retired' })
        }} />
      </> : <p>Deployed contract · No original key. {target === 'treasury'
        ? 'This shared Safe requires two of its three owners to approve changes.'
        : 'Meridian Predict uses ZeroDev Kernel on Robinhood Chain.'} Preview extensions for this deployed account.</p>}
    </div>
  )

  const extensionsPanel = name === 'Ambire' || name === 'MetaMask DeleGator'
    ? <BuiltInFeatures name={name} />
    : available.length > 0 && (
      <section className="implementation-extensions" aria-label="Extensions">
        <div className="policy-label">
          <h3>Extensions</h3>
          {extensions.length > 0 && <small>{extensions.length} enabled</small>}
        </div>
        {available.map(item => <label key={item}>{item}
          <input type="checkbox" checked={extensions.includes(item)} onChange={e => update({
            ...draft, extensions: e.target.checked ? [...extensions, item] : extensions.filter(x => x !== item),
          })} />
        </label>)}
      </section>
    )

  const actions = changed ? (
    <div className="implementation-apply">
      {retiring && <label className="authority-confirm">
        <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
        I understand retirement is permanent on {targetChain(target)}. Even switching wallets cannot restore the original key.
      </label>}
      {demo.assignments[target].customId && <PolicyCompatibility target={target} implementation={draft} />}
      {blocked ? <p role="alert">Return to {implementationName(saved.name)} and assign Default Policy before switching to this single-key implementation.</p> : <>
        {requirements.length > 0 && <p>{requirements.join(' ')}</p>}
        <p>{name === 'Custom' ? 'Contract code and compatibility are unverified. ' : ''}Applying this preview clears pending approvals on {targetChain(target)}. No funds move.</p>
      </>}
      <button className="wa-submit" disabled={!valid || blocked || (retiring && !confirmed)} onClick={() => { demo.setImplementation(target, draft); close?.() }}>Apply preview</button>
    </div>
  ) : close && <Link to="/terminal/security">View Security <ChevronRight size={15} /></Link>

  if (close) return <>{configuration}{extensionsPanel}{actions}</>

  return (
    <div className="key-accounts implementation-editor">
      {personal && <ImplementationTabs name={name} choose={choose} />}
      <section className="portfolio-panel key-signers">
        <div className="implementation">
          <div className={extensionsPanel ? 'key-policy-grid' : undefined}>
            {configuration}
            {extensionsPanel}
          </div>
          {actions}
        </div>
        {switching
          ? <p className="implementation-pending">Apply the preview to manage policies for {implementationName(name)} on {targetChain(target)}.</p>
          : children}
      </section>
    </div>
  )
}

export function ImplementationSection({ demo, children }: { demo: Demo; children: ReactNode }) {
  const target = demo.implementationTarget
  return (
    <section id="account-implementation" className="key-section" tabIndex={-1} aria-labelledby="implementation-heading">
      <div className="key-heading">
        <h2 id="implementation-heading">Account implementation</h2>
        {demo.accountId === 'personal'
          ? <ImplementationNetwork value={targetChain(target)} select={demo.selectImplementationNetwork} />
          : <small>{implementationName(demo.implementations[target].name)} · {targetChain(target)}</small>}
      </div>
      <Editor key={target} demo={demo} target={target}>{children}</Editor>
    </section>
  )
}

export function ImplementationShortcut({ demo }: { demo: Demo }) {
  const target = demo.implementationTarget
  const { name } = demo.implementations[target]
  const policy = policyChoice(demo.assignments[target])
  const PolicyIcon = policyIcons[policy]
  const label = [implementationName(name), policy, targetChain(target)].join(' · ')
  return (
    <Link className="implementation-open" aria-label={label} data-tooltip={label}
      aria-description="Account implementation and policy" to="/terminal/security#account-implementation">
      {icons[name]}
      <span className="implementation-divider" aria-hidden="true" />
      <PolicyIcon size={15} aria-hidden="true" />
    </Link>
  )
}

export default function AccountImplementation({ demo, account }: { demo: Demo; account: Account }) {
  const title = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const current = account.id === 'personal' ? demo.personalTarget : account.id
  const { name, address } = demo.implementations[current]
  const [open, setOpen] = useState(false)
  useEffect(() => { if (open) openDialog(dialog.current) }, [open])
  return (
    <div className="implementation-row">
      <dt>Account implementation</dt>
      <dd>
        <button className="implementation-open" aria-description="Account implementation" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          {icons[name]}
          <span>{implementationName(name)}{address && ' ' + shortAccount(address)}</span>
          <ChevronRight size={16} />
        </button>
        <dialog ref={dialog} className="wallet-action implementation" aria-labelledby={title} onClose={() => setOpen(false)}
          onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
          {open && <div className="implementation-body">
            <header>
              <h2 id={title}>Account implementation</h2>
              <button className="icon" aria-label="Close" onClick={() => dialog.current?.close()}><X size={18} /></button>
            </header>
            <div className="implementation-account">
              {icons[name]}
              <div>{account.name}<small>{implementationName(name)} · Demo</small></div>
            </div>
            <Editor demo={demo} target={current} close={() => dialog.current?.close()} />
          </div>}
        </dialog>
      </dd>
    </div>
  )
}
