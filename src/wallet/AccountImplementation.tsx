import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, ArrowLeftRight, ChevronRight, CodeXml, KeyRound, Layers, LockKeyhole, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useActiveTab } from '../DetailTabs'
import { useSlidingHighlight } from '../useSlidingHighlight'
import { openDialog } from '../openDialog'
import { shortAccount, type Account, type Demo } from './AccountMark'
import { policyChoice } from './address-policies'
import { policyIcons } from './AddressPolicy'
import { ownerOnlyImplementation, policyRequirements } from './policy-compatibility'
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

const batching = ['Transaction batching', 'Group multiple calls, like approving a token and swapping it, into one transaction.']
const signatures = ['Contract signatures', 'Apps that support ERC-1271 can ask your account to verify a signed message or order.']
const features = {
  Kernel: [
    batching, signatures,
    ['Modular validation', 'A root validator controls the account. Additional validators can authorize specific actions.'],
  ],
  Safe: [
    ['Multiple owners', 'Each owner can propose and approve transactions.'],
    ['Approval threshold', 'Choose how many owners must approve. Enabled modules can have their own execution rules.'],
    ['Guard support', 'A guard can check transactions before and after execution. Module transactions need a separate module guard.'],
  ],
  Ambire: [
    batching,
    ['Additional signing keys', 'An ordinary additional signer has full access. Limiting that access requires a compatible validator.'],
    signatures,
  ],
  'MetaMask DeleGator': [
    batching,
    ['Scoped permissions', 'Sign a grant offchain. The delegation manager checks its limits when the app acts. You can disable a grant onchain.'],
    signatures,
  ],
}

const accountProposals = [
  {
    title: 'Externally-owned account',
    icon: <KeyRound size={16} />,
    link: 'Read EIP-7702',
    href: 'https://eips.ethereum.org/EIPS/eip-7702',
    features: [
      ['By default', 'One signer. No built-in smart account features.'],
      ['Original key', 'The key is tied to the address and can always sign directly.'],
      ['Delegation', <>A <code>set code</code> transaction lets you delegate to a smart account implementation.</>],
    ],
    changeable: true,
    implementation: 'The original key can replace or clear the delegation.',
  },
  {
    title: 'Frames',
    icon: <Layers size={16} />,
    link: 'Read EIP-8141',
    href: 'https://eips.ethereum.org/EIPS/eip-8141#set-delegate-in-the-default-code',
    features: [
      ['Signing', <>One key by default. <a href="https://github.com/ethereum/EIPs/pull/13025" target="_blank" rel="noopener noreferrer">lightclient’s Keystore draft</a> supports multisig.</>],
      ['Key rotation', 'The current and new keys both sign.'],
      ['Session keys', 'No session keys in the default code.'],
    ],
    changeable: true,
    implementation: 'You can switch wallets and keep your address. The new wallet controls future changes.',
  },
  {
    title: 'The Ethereum Account',
    icon: <img src="/brand/eth.svg" width="14" height="22" alt="" />,
    link: 'Read proposal',
    href: '/ethereum-account',
    features: [
      ['Signing', 'Choose a threshold, like 2 of 3 keys.'],
      ['Key rotation', 'The current and new signing groups both approve.'],
      ['Session keys', 'Issue Tempo-style keys with an expiry, allowed calls and per-token limits.'],
    ],
    changeable: false,
    implementation: '(Custom accounts can be deployed as standard smart contracts.)',
  },
] as const

function DefaultAccountComparison() {
  return (
    <section className="default-account-proposals" aria-label="Default account proposals">
      {accountProposals.map(proposal => (
        <div key={proposal.href} className={'account-proposal' + (proposal.href === '/ethereum-account' ? ' demo-glow' : '')}>
          <h3>{proposal.icon}{proposal.title}</h3>
          {proposal.features.map(([title, description]) => (
            <span key={title}><b>{title}</b>{description}</span>
          ))}
          <span className="proposal-implementation">
            <b>{proposal.changeable ? <ArrowLeftRight size={14} /> : <LockKeyhole size={14} />}
              {proposal.changeable ? 'Can change implementation' : 'Can’t change implementation'}
            </b>
            {proposal.implementation}
          </span>
          <a href={proposal.href} target="_blank" rel="noopener noreferrer">
            {proposal.link}<ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </div>
      ))}
    </section>
  )
}

function BuiltInFeatures({ wallet }: { wallet: Implementation }) {
  const { name } = wallet
  if (name === 'Default') return <DefaultAccountComparison />
  const rules = name === 'Custom' ? [] : features[name]
  return (
    <section className="implementation-features" aria-label="Built in">
      <div className="policy-label"><h3>Built in</h3></div>
      {name === 'Custom' && <p>Unverified. This contract can control your account.</p>}
      {rules.map(([label, detail]) => (
        <details key={label}>
          <summary>{label}<ChevronRight size={14} aria-hidden="true" /></summary>
          {label === 'Scoped permissions' && <div className="permission-example">
            <strong>Example grant</strong>
            <span>Up to 10 USDC per day for 7 days</span>
          </div>}
          <p>{detail}</p>
        </details>
      ))}
      {!['Kernel', 'Safe'].includes(name) && <div className="policy-label">
        <h3>Extensions</h3><small>{name === 'Custom' ? 'Unknown' : 'None configured'}</small>
      </div>}
    </section>
  )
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
  const { preset } = demo.assignments[target]
  const blocked = ownerOnlyImplementation(draft) && preset !== 'Default Policy'
  const requirements = policyRequirements(draft, preset)
  const valid = name !== 'Custom' || (/^0x[0-9a-f]{40}$/i.test(address) && !/^0x0{40}$/i.test(address))
  const switching = saved.name !== name || saved.address !== draft.address
  const actionLabel = !switching ? 'Save changes' : name === 'Default'
    ? 'Return to Default Account' : 'Delegate to this smart account implementation'
  const changed = switching ||
    extensions.length !== saved.extensions.length || extensions.some(item => !saved.extensions.includes(item))

  function choose(item: Implementation['name']) {
    if (item === name) return
    update(item === saved.name ? saved : { name: item, extensions: [], authority: saved.authority })
  }

  const configuration = name === 'Custom' && (
    <label className="wa-field">
      Implementation address
      <input autoComplete="off" spellCheck={false} placeholder="0x…" value={address}
        onChange={e => update({ ...draft, address: e.target.value.trim() })} />
      {address && !valid && <small>Enter a nonzero address with 40 hexadecimal digits after 0x.</small>}
    </label>
  )

  const capabilities = <BuiltInFeatures key={name} wallet={draft} />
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
      <div className="implementation-save">
        {name === 'MetaMask DeleGator' && saved.authority === 'retired' &&
          <p className="implementation-warning">This DeleGator requires the original key, which is retired on this network.</p>}
        {blocked ? <p role="alert">Assign Default Policy in {implementationName(saved.name)} before switching to a single-key account.</p> : <>
          {requirements.length > 0 && <p>{requirements.join(' ')}</p>}
          <p>Saving clears pending approvals on {targetChain(target)}.</p>
        </>}
      </div>
      <div className="implementation-buttons">
        <button className="implementation-cancel" onClick={() => update(saved)}>Cancel</button>
        <button className="wa-submit" disabled={!valid || blocked} onClick={() => {
          demo.setImplementation(target, draft)
          close?.()
        }}>{actionLabel}</button>
      </div>
    </div>
  ) : close && <Link to="/terminal/security">View Security <ChevronRight size={15} /></Link>

  if (close) return <>{configuration}{capabilities}{extensionsPanel}{actions}</>

  return (
    <div className="key-accounts implementation-editor">
      {personal && <ImplementationTabs name={name} choose={choose} />}
      <section className="portfolio-panel key-signers">
        <div className="implementation">
          <div className="implementation-grid">
            {configuration}
            {capabilities}
            {extensionsPanel}
          </div>
          {actions}
        </div>
        {!switching && children}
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
              <div>{account.name}<small>{implementationName(name)}</small></div>
            </div>
            <Editor demo={demo} target={current} close={() => dialog.current?.close()} />
          </div>}
        </dialog>
      </dd>
    </div>
  )
}
