import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, ArrowLeftRight, ChevronRight, CodeXml, KeyRound, Layers, LockKeyhole, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useActiveTab } from '../DetailTabs'
import { useSlidingHighlight } from '../useSlidingHighlight'
import { openDialog } from '../openDialog'
import { shortAccount, type Account, type Demo } from './AccountMark'
import { policyChoice } from './address-policies'
import { policyIcons } from './AddressPolicy'
import { canKeepPolicy, policyRequirements, supportsPolicies } from './policy-compatibility'
import PolicyCompatibility from './PolicyCompatibility'
import { choices, implementationName, targetAccount, targetChain, type Implementation, type Target } from './implementations'
import ImplementationNetwork from './ImplementationNetwork'
import ExtensionOptions, { extensionDefaults } from './ExtensionOptions'
import { CustomImplementation, ImplementationLinks } from './ImplementationLinks'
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
    ['Modular validation', 'A root validator checks owner signatures. Other validators can authorize specific actions. A weighted multisig validator can require two or more signers.'],
  ],
  Safe: [
    ['Multiple owners', 'The current owners can add or remove signers if enough of them approve.'],
    ['Approval threshold', 'Choose how many owners must approve a standard Safe transaction. Enabled modules can execute under separate rules.'],
    ['Guard support', 'A guard can check transactions before and after execution. Safe 1.5 and later also support a separate guard for module transactions.'],
  ],
  Ambire: [
    batching,
    ['Additional signing keys', 'Separate keys can each act alone. To require both signatures, authorize the pair as a single signing group.'],
    ['External validators', 'A configured validator can check special permissions, such as recovery with a signed email and a second key.'],
    signatures,
  ],
  'MetaMask DeleGator': [
    ['Owner signature', 'This stateless DeleGator uses the original Ethereum key. It has no passkey or multisig owner setting.'],
    ['Scoped permissions', 'Sign a grant offchain. The delegation manager checks the token limit and expiry when the app uses it. You can disable the grant onchain.'],
    batching, signatures,
  ],
}

const extensionOptions = {
  Kernel: [
    ['Session keys', 'Give a key permission to call specific functions within limits you set.'],
    ['Passkeys', 'Use a WebAuthn validator to approve actions with a passkey.'],
    ['Social recovery', 'Guardians can replace a lost signer through a recovery action compatible with your validator.'],
  ],
  Safe: [
    ['Spending limits', 'An allowance module lets a delegate spend a set amount of a token. The allowance can reset periodically.'],
    ['Recurring payments', 'A scheduling module authorizes regular payments to one recipient.'],
    ['Social recovery', 'A recovery module lets guardians replace owners after a waiting period.'],
  ],
} as const

const accountProposals = [
  {
    title: 'Externally-owned account',
    status: 'Current',
    icon: <KeyRound size={16} />,
    link: 'Read EIP-7702',
    href: 'https://eips.ethereum.org/EIPS/eip-7702',
    features: [
      ['By default', 'No code is deployed at this address.'],
      ['Signing', 'One key controls the account and can always sign directly.'],
      ['Smart account features', 'None until you delegate.'],
    ],
    changeable: true,
    implementation: 'Choose an implementation above, then sign an EIP-7702 authorization to delegate to its address.',
  },
  {
    title: 'Frames',
    status: 'Next',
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
    status: 'Proposed',
    icon: <img src="/brand/eth.svg" width="14" height="22" alt="" />,
    link: 'Read proposal',
    href: '/ethereum-account',
    features: [
      ['Signing', 'Choose a threshold, like 2 of 3 keys.'],
      ['Key rotation', 'The current and new signing groups both approve.'],
      ['Session keys', 'Issue Tempo-style keys with an expiry, allowed calls and per-token limits.'],
    ],
    changeable: false,
    implementation: 'Custom accounts can still be deployed as standard smart contracts.',
  },
] as const

function DefaultAccountComparison() {
  const track = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const last = accountProposals.length - 1

  function select(index: number) {
    const el = track.current!
    el.scrollTo({ left: (el.scrollWidth - el.clientWidth) * index / last })
  }

  return (
    <section className="default-account-proposals" aria-label="Default account proposals">
      <div className="proposal-track" ref={track} onScroll={({ currentTarget: el }) => {
        const range = el.scrollWidth - el.clientWidth
        if (range > 0) setActive(Math.max(0, Math.min(last, Math.round(last * el.scrollLeft / range))))
      }}>
        {accountProposals.map(proposal => (
          <div key={proposal.href} className={'account-proposal' + (proposal.href === '/ethereum-account' ? ' demo-glow' : '')}>
            <h3>{proposal.icon}{proposal.title}<small>{proposal.status}</small></h3>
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
      </div>
      <div className="proposal-dots" role="group" aria-label="Choose an account model">
        {accountProposals.map(({ title }, index) => (
          <button key={title} type="button" aria-label={title} aria-pressed={active === index} onClick={() => select(index)} />
        ))}
      </div>
    </section>
  )
}

function BuiltInFeatures({ wallet }: { wallet: Implementation }) {
  const { name } = wallet
  if (name === 'Default') return <DefaultAccountComparison />
  if (name === 'Custom') return null
  return (
    <section className="implementation-features" aria-label="Built in">
      <div className="policy-label"><h3>Built in</h3></div>
      {features[name].map(([label, detail]) => (
        <details key={label}>
          <summary>{label}<ChevronRight size={14} aria-hidden="true" /></summary>
          {label === 'Scoped permissions' && <div className="permission-example">
            <strong>Example grant</strong>
            <span>Up to 10 USDC per day for 7 days</span>
          </div>}
          <p>{detail}</p>
        </details>
      ))}
      {name === 'Safe' && wallet.authority !== 'contract' && <p className="implementation-warning">
        This design uses Safe’s experimental <a href="https://github.com/5afe/safe-eip7702/blob/main/safe-eip7702-contracts/contracts/SafeEIP7702Proxy.sol" target="_blank" rel="noopener noreferrer">7702 proxy</a>. Never delegate directly to the linked Safe singleton.
      </p>}
    </section>
  )
}

function Editor({ demo, target, startOnDefault, close, children }: {
  demo: Demo; target: Target; startOnDefault?: boolean; close?: () => void; children?: ReactNode
}) {
  const saved = demo.implementations[target]
  const [edit, update] = useState<Implementation>()
  const comparing = !edit && startOnDefault && saved.name !== 'Default'
  const draft: Implementation = edit ?? (comparing ? { name: 'Default', authority: saved.authority, extensions: [] } : saved)
  const options = useRef<HTMLDivElement>(null)
  const { name, extensions, address = '' } = draft
  const personal = targetAccount(target) === 'personal'
  const available = name === 'Kernel' || name === 'Safe' ? extensionOptions[name] : []
  const { preset } = demo.assignments[target]
  const blocked = !canKeepPolicy(draft, demo.assignments[target])
  const requirements = policyRequirements(draft, preset)
  const valid = name !== 'Custom' || (/^0x[0-9a-f]{40}$/i.test(address) && !/^0x0{40}$/i.test(address))
  const switching = saved.name !== name || saved.address !== draft.address
  const actionLabel = !switching ? 'Save changes' : name === 'Default'
    ? 'Return to Default Account' : 'Delegate to this smart account implementation'
  const compactLabel = name === 'Default' ? 'Return to Default'
    : 'Delegate to ' + (name === 'Custom' ? 'contract' : name === 'MetaMask DeleGator' ? 'DeleGator' : name)
  const changed = switching || extensions.length !== saved.extensions.length || extensions.some(item =>
    !saved.extensions.includes(item) || JSON.stringify(saved.settings?.[item]) !== JSON.stringify(draft.settings?.[item]))

  function choose(item: Implementation['name']) {
    if (item === name) return
    update(item === saved.name ? saved : { name: item, extensions: [], authority: saved.authority })
  }

  const configuration = name === 'Custom' && (
    <CustomImplementation address={address} valid={valid} network={targetChain(target)}
      change={value => update({ ...draft, address: value })} />
  )

  const capabilities = <BuiltInFeatures key={name} wallet={draft} />
  const extensionsPanel = available.length > 0 ? (
    <section className="implementation-extensions" aria-label="Extensions">
      <div className="policy-label">
        <h3>Extensions</h3>
        {extensions.length > 0 && <small>{extensions.length} enabled</small>}
      </div>
      {available.map(([item, detail]) => (
        <div key={name + item} className="implementation-extension">
          <details>
            <summary>{item}<ChevronRight size={14} aria-hidden="true" /></summary>
            <p>{detail}</p>
          </details>
          <label>
            <input type="checkbox" aria-label={item} checked={extensions.includes(item)}
              onChange={e => update({ ...draft, extensions: e.target.checked
                ? [...extensions, item] : extensions.filter(x => x !== item) })} />
          </label>
        </div>
      ))}
    </section>
  ) : (name === 'Ambire' || name === 'MetaMask DeleGator') && (
    <p className="implementation-empty">This implementation has no configuration or extensions.</p>
  )

  const settings = extensions.length > 0 && (
    <div ref={options} className="implementation-settings">
      {available.map(([item]) => {
        if (!extensions.includes(item)) return null
        const values = draft.settings?.[item] ?? extensionDefaults[item]
        return (
          <section key={name + item} className="extension-settings" aria-label={item}>
            <h4>{item}</h4>
            <ExtensionOptions item={item} values={values} demo={demo} target={target} ready={!changed}
              change={(field, value) => update({ ...draft, settings: {
                ...draft.settings, [item]: { ...values, [field]: value },
              } })} />
          </section>
        )
      })}
    </div>
  )

  const links = name !== 'Default' && name !== 'Custom' && <ImplementationLinks name={name} />
  const actions = changed ? (
    <div className="implementation-apply">
      {!blocked && demo.assignments[target].customId && <PolicyCompatibility target={target} implementation={draft} />}
      <div className="implementation-save">
        {name === 'MetaMask DeleGator' && saved.authority === 'retired' &&
          <p className="implementation-warning">This DeleGator requires the original key, which is retired on this network.</p>}
        {blocked ? <p role="alert">Assign Default Policy in {implementationName(saved.name)} before switching to {implementationName(name)}.</p> : <>
          {requirements.length > 0 && <p>{requirements.join(' ')}</p>}
          <p>{comparing && implementationName(saved.name) + ' is active. '}Saving clears pending approvals on {targetChain(target)}.</p>
        </>}
      </div>
      <div className="implementation-buttons">
        {!comparing && <button className="implementation-cancel" onClick={() => update(saved)}>Cancel</button>}
        {links}
        <button className="wa-submit" disabled={!valid || blocked} onClick={() => {
          const invalid = options.current?.querySelector<HTMLInputElement>('input:invalid, select:invalid')
          if (invalid) {
            invalid.reportValidity()
            return
          }
          demo.setImplementation(target, draft)
          update(draft)
          close?.()
        }}>
          {switching ? <>
            <span className="implementation-action-full">{actionLabel}</span>
            <span className="implementation-action-short">{compactLabel}</span>
          </> : actionLabel}
        </button>
      </div>
    </div>
  ) : <>
    {links}
    {close && <Link to="/terminal/security">View Security <ChevronRight size={15} /></Link>}
  </>

  if (close) return <>{configuration}{capabilities}{extensionsPanel}{settings}{actions}</>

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
          {settings}
          {actions}
        </div>
        {!switching && supportsPolicies(saved) && children}
      </section>
    </div>
  )
}

export function ImplementationSection({ demo, children }: { demo: Demo; children: ReactNode }) {
  const target = demo.implementationTarget
  const { hash, search } = useLocation()
  // A plain visit opens the comparison. Deep links and network changes inspect the saved account.
  const [landing, setLanding] = useState(!hash && !search && demo.accountId === 'personal' ? target : null)
  if (landing && landing !== target) setLanding(null)
  return (
    <section id="account-implementation" className="key-section" tabIndex={-1} aria-labelledby="implementation-heading">
      <div className="key-heading">
        <h2 id="implementation-heading">Account implementation</h2>
        {demo.accountId === 'personal'
          ? <ImplementationNetwork value={targetChain(target)} select={demo.selectImplementationNetwork} />
          : <small>{implementationName(demo.implementations[target].name)} · {targetChain(target)}</small>}
      </div>
      <Editor key={target} demo={demo} target={target} startOnDefault={landing === target}>{children}</Editor>
    </section>
  )
}

export function ImplementationShortcut({ demo }: { demo: Demo }) {
  const target = demo.implementationTarget
  const wallet = demo.implementations[target]
  const policy = supportsPolicies(wallet) ? policyChoice(demo.assignments[target]) : null
  const PolicyIcon = policy && policyIcons[policy]
  const label = [implementationName(wallet.name), policy, targetChain(target)].filter(Boolean).join(' · ')
  return (
    <Link className="implementation-open" aria-label={label} data-tooltip={label}
      aria-description={policy ? 'Account implementation and policy' : 'Account implementation'} to="/terminal/security#account-implementation">
      {icons[wallet.name]}
      {PolicyIcon && <>
        <span className="implementation-divider" aria-hidden="true" />
        <PolicyIcon size={15} aria-hidden="true" />
      </>}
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
