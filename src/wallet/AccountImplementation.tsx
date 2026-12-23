import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ChevronRight, CodeXml, KeyRound, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useActiveTab } from '../DetailTabs'
import { useSlidingHighlight } from '../useSlidingHighlight'
import { openDialog } from '../openDialog'
import { shortAccount, type Account, type Demo } from './AccountMark'
import Draft from './Draft'
import PolicyCompatibility from './PolicyCompatibility'
import { choices, implementationName, targetAccount, targetChain, type Implementation, type Target } from './implementations'
import ImplementationNetwork from './ImplementationNetwork'
import './implementation.css'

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

function Delegation({ target, name }: { target: Target; name: Implementation['name'] }) {
  const isDefault = name === 'Default'
  const mainnet = target === 'personal'
  const activeKey = !mainnet || name === 'MetaMask DeleGator' || name === 'Ambire'
  return <>
    <div className="wa-field">
      <div className="wa-row">Delegation
        {activeKey ? isDefault ? <span>None</span> : <a href="https://eips.ethereum.org/EIPS/eip-7702" target="_blank" rel="noreferrer">EIP-7702</a>
          : <span>{isDefault ? 'Ethereum Default' : 'Wallet-controlled'} <Draft topic={isDefault ? 'defaultAccount' : 'delegation'} /></span>}
      </div>
      <div className="wa-row">Original key<span>{activeKey ? 'Active' : 'Permanently retired'}</span></div>
    </div>
    {isDefault && <p>{!mainnet
      ? 'The original key approves transactions directly on ' + targetChain(target) + '.'
      : 'One configured key approves transactions through Ethereum’s default code. The original key stays retired.'}</p>}
    {mainnet && activeKey && <p>This EIP-7702 example assumes the original key was never retired.</p>}
    {activeKey && !isDefault && (
      <details>
        <summary><ChevronRight size={15} />Can I remove the delegation?</summary>
        <p>The original key can spend directly or clear the delegation without the wallet’s permission. This leaves the address and balances in place.</p>
      </details>
    )}
  </>
}

function Editor({ demo, target, close, children }: {
  demo: Demo; target: Target; close?: () => void; children?: ReactNode
}) {
  const saved = demo.implementations[target]
  const [draft, update] = useState(saved)
  const { name, extensions, address = '' } = draft
  const personal = targetAccount(target) === 'personal'
  const available = name === 'Kernel' ? ['Session keys', 'Passkeys', 'Social recovery']
    : name === 'Safe' ? ['Spending limits', 'Recurring payments', 'Social recovery'] : []
  const valid = name !== 'Custom' || (/^0x[0-9a-f]{40}$/i.test(address) && !/^0x0{40}$/i.test(address))
  const switching = saved.name !== name || saved.address !== draft.address
  const changed = switching ||
    extensions.length !== saved.extensions.length || extensions.some(item => !saved.extensions.includes(item))

  const configuration = (
    <div className="implementation-configuration">
      {personal ? <>
        {name === 'Custom' && <label className="wa-field">
          Implementation address
          <input autoComplete="off" spellCheck={false} placeholder="0x…" value={address}
            onChange={e => update({ ...draft, address: e.target.value.trim() })} />
          {address && !valid && <small>Enter a nonzero address with 40 hexadecimal digits after 0x.</small>}
        </label>}
        <Delegation key={name} target={target} name={name} />
      </> : <p>{target === 'treasury'
        ? 'This shared Safe requires two of its three owners to approve changes.'
        : 'Meridian Predict uses ZeroDev Kernel on Robinhood Chain.'} Preview extensions for this deployed account.</p>}
    </div>
  )

  const extensionsPanel = available.length > 0 && (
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
      {demo.assignments[target].customId && <PolicyCompatibility target={target} implementation={draft} />}
      <p>{name === 'Custom' ? 'Contract code and compatibility are unverified. ' : ''}Preview only. Signing rules and funds stay unchanged.</p>
      <button className="wa-submit" disabled={!valid} onClick={() => { demo.setImplementation(target, draft); close?.() }}>Apply preview</button>
    </div>
  ) : close && <Link to="/terminal/security">View Security <ChevronRight size={15} /></Link>

  if (close) return <>{configuration}{extensionsPanel}{actions}</>

  return (
    <div className="key-accounts implementation-editor">
      {personal && <ImplementationTabs name={name} choose={item => {
        if (item !== name) update(item === saved.name ? saved : { name: item, extensions: [] })
      }} />}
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

type Props = { demo: Demo; account?: Account; compact?: boolean; toolbar?: boolean }

export default function AccountImplementation({ demo, account = demo.account, compact, toolbar }: Props) {
  const title = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const personal = account.id === 'personal'
  const current = personal ? demo.personalTarget : account.id
  const { name, address } = demo.implementations[current]
  const [open, setOpen] = useState(false)
  useEffect(() => { if (open) openDialog(dialog.current) }, [open])
  const label = (
    <>
      {icons[name]}
      <span>{implementationName(name)}{!toolbar && address && ' ' + shortAccount(address)}{personal && current !== 'personal' && ' · ' + targetChain(current)}</span>
      <ChevronRight size={toolbar ? 14 : 16} />
    </>
  )
  const link = (
    <Link className="implementation-open" aria-description="Account implementation" to="/terminal/security#account-implementation">
      {label}
    </Link>
  )
  if (toolbar) return link
  return (
    <div className="implementation-row">
      <dt>Account implementation</dt>
      <dd>
        {!compact ? link : <>
          <button className="implementation-open" aria-description="Account implementation" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            {label}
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
        </>}
      </dd>
    </div>
  )
}
