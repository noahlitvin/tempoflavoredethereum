import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronRight, CodeXml, KeyRound, X } from 'lucide-react'
import { Link, useMatch } from 'react-router-dom'
import { openDialog } from '../openDialog'
import AccountMark, { shortAccount, type Account, type Demo } from './AccountMark'
import Draft from './Draft'
import { choices, type Implementation, type Target } from './implementations'
import { Selector } from './WalletChart'
import './implementation.css'

const icons = {
  Default: <KeyRound />, Custom: <CodeXml />,
  Kernel: <img className="kernel-mark" src="/brand/zerodev.svg" alt="" />,
  Safe: <img src="/brand/safe.png" alt="" />,
  'MetaMask DeleGator': <img src="/brand/wallets/metamask.png" alt="" />,
  Ambire: <img src="/brand/wallets/ambire.png" alt="" />,
}

function Delegation({ base, isDefault }: { base: boolean; isDefault: boolean }) {
  return <>
    <div className="wa-field">
      <div className="wa-row">Delegation
        {base ? isDefault ? <span>None</span> : <a href="https://eips.ethereum.org/EIPS/eip-7702" target="_blank" rel="noreferrer">EIP-7702</a>
          : <span>{isDefault ? 'Ethereum Default' : 'Wallet-controlled'} <Draft topic={isDefault ? 'defaultAccount' : 'delegation'} /></span>}
      </div>
      <div className="wa-row">Original key<span>{base ? 'Active' : 'Permanently retired'}</span></div>
    </div>
    {isDefault && <p>{base
      ? 'The original key approves transactions directly on Base.'
      : 'One configured key approves transactions through Ethereum’s default code. The original key stays retired.'}</p>}
    {base && !isDefault && (
      <details>
        <summary><ChevronRight size={15} />Can I remove the delegation?</summary>
        <p>The original key can spend directly or clear the delegation without the wallet’s permission. This leaves the address and balances in place.</p>
      </details>
    )}
  </>
}

function Editor({ demo, target, close }: { demo: Demo; target: Target; close: () => void }) {
  const saved = demo.implementations[target]
  const [draft, update] = useState(saved)
  const security = useMatch('/terminal/security')
  const [choosing, choose] = useState(false)
  const { name, extensions, address = '' } = draft
  const base = target === 'base'
  const personal = target === 'personal' || base
  const descriptions = {
    Default: base ? 'Clear delegation and use the original key.' : 'Use one configured key with Ethereum’s default code.',
    Kernel: 'A modular smart account by ZeroDev.',
    Safe: 'Set an approval threshold for one or more owners.',
    'MetaMask DeleGator': base ? 'Delegate actions with specific permissions.' : 'Requires the original key. Try Base.',
    Ambire: base ? 'Use Ambire’s smart account with the original key.' : 'Requires the original key. Try Base.',
    Custom: 'Enter an implementation contract address.',
  }
  const available = name === 'Kernel' ? ['Session keys', 'Passkeys', 'Social recovery']
    : name === 'Safe' ? ['Spending limits', 'Recurring payments', 'Social recovery'] : []
  const valid = name !== 'Custom' || (/^0x[0-9a-f]{40}$/i.test(address) && !/^0x0{40}$/i.test(address))
  const changed = saved.name !== name || saved.address !== draft.address ||
    extensions.length !== saved.extensions.length || extensions.some(item => !saved.extensions.includes(item))

  function option(item: Implementation['name']) {
    const disabled = !base && (item === 'MetaMask DeleGator' || item === 'Ambire')
    return (
      <div className="implementation-option" key={item}>
        <button disabled={disabled} aria-pressed={name === item} onClick={() => {
          if (item !== name) update(item === saved.name ? saved : { name: item, extensions: [] })
          choose(false)
        }}>
          {icons[item]}<span>{item}<small>{descriptions[item]}</small></span>
          {name === item && <Check size={15} />}
        </button>
        {!base && item === 'Default' && <Draft topic="defaultAccount" />}
      </div>
    )
  }

  return <>
    {personal ? <>
      <div className="implementation-options">
        <button aria-label="Change implementation" aria-expanded={choosing} onClick={() => choose(!choosing)}>
          {choosing ? <span>Choose implementation</span> : <>
            {icons[name]}<span>{name}{name !== 'Custom' && <small>{descriptions[name]}</small>}</span>
          </>}
          <ChevronDown size={16} />
        </button>
        {choosing && choices.map(option)}
      </div>
      {!choosing && name === 'Custom' && <label className="wa-field">
        Implementation address
        <input autoComplete="off" spellCheck={false} placeholder="0x…" value={address}
          onChange={e => update({ ...draft, address: e.target.value.trim() })} />
        {address && !valid && <small>Enter a nonzero address with 40 hexadecimal digits after 0x.</small>}
      </label>}
      {!choosing && <Delegation key={name} base={base} isDefault={name === 'Default'} />}
    </> : <p>{target === 'treasury'
      ? 'This shared Safe requires two of its three owners to approve changes.'
      : 'Meridian Predict uses ZeroDev Kernel on Robinhood Chain.'} Preview extensions for this deployed account.</p>}
    {!choosing && available.length > 0 && <details className="implementation-extensions" key={name}>
      <summary>
        <ChevronRight size={15} />Extensions
        {extensions.length > 0 && <small>{extensions.length} enabled</small>}
      </summary>
      {available.map(item => <label key={item}>{item}
        <input type="checkbox" checked={extensions.includes(item)} onChange={e => update({
          ...draft, extensions: e.target.checked ? [...extensions, item] : extensions.filter(x => x !== item),
        })} />
      </label>)}
    </details>}
    {!choosing && (changed ? <div className="implementation-apply">
      <p>{name === 'Custom' ? 'Contract code and compatibility are unverified. ' : ''}Preview only. Signing rules and funds stay unchanged.</p>
      <button className="wa-submit" disabled={!valid} onClick={() => { demo.setImplementation(target, draft); close() }}>Apply preview</button>
    </div> : !security && <Link to="/terminal/security">View Security <ChevronRight size={15} /></Link>)}
  </>
}

type Props = { demo: Demo; account?: Account; compact?: boolean; toolbar?: boolean }

export default function AccountImplementation({ demo, account = demo.account, compact, toolbar }: Props) {
  const title = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const personal = account.id === 'personal'
  const current = personal && demo.showBaseImplementation ? 'base' : account.id
  const { name, address } = demo.implementations[current]
  const [network, select] = useState<'Ethereum' | 'Base'>('Ethereum')
  const [open, setOpen] = useState(false)
  useEffect(() => { if (open) openDialog(dialog.current) }, [open])
  const target = personal && network === 'Base' ? 'base' : account.id
  const label = (
    <>
      {icons[name]}
      <span>{name}{!toolbar && address && ' ' + shortAccount(address)}{current === 'base' && ' · Base'}</span>
      <ChevronRight size={toolbar ? 14 : 16} />
    </>
  )
  if (toolbar) return (
    <Link className="implementation-open" aria-description="Account implementation" to="/terminal/security#account-implementation">
      {label}
    </Link>
  )
  return (
    <div className="implementation-row">
      <dt>Account implementation{!compact && <small>How this address approves transactions</small>}</dt>
      <dd>
        <button className="implementation-open" aria-description="Account implementation" aria-haspopup="dialog" onClick={() => {
          select(current === 'base' ? 'Base' : 'Ethereum')
          setOpen(true)
        }}>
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
              {personal ? <AccountMark id={account.id} /> : icons[name]}
              <div>{account.name}<small>{demo.implementations[target].name} · Demo</small></div>
            </div>
            {personal && <Selector name="Implementation network" options={['Ethereum', 'Base']} value={network} select={select} />}
            <Editor key={target} demo={demo} target={target} close={() => dialog.current?.close()} />
          </div>}
        </dialog>
      </dd>
    </div>
  )
}
