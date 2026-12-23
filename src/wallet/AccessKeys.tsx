import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AppWindow, ArrowRight, Bot, ChevronRight, Fingerprint, KeyRound, Pencil, ShieldCheck, Unlink, Usb, type LucideIcon } from 'lucide-react'
import { Copy } from '../shared'
import { builtInSigners, ownerSigner, appKey, type Signer, durationDays, sampleApp, validDailyLimit, type Connection } from './useAgentAccess'
import type { Demo } from './AccountMark'
import { accountName } from './wallet-data'
import NewKey from './NewKey'
import type { Target } from './implementations'
import { personalPresets, policyDescriptions, policyName, type Preset } from './address-policies'
import AgentServices from './AgentServices'
import { Selector } from './WalletChart'
import Draft from './Draft'
import CurrentPolicy, { usePolicySelection } from './KeySigners'
import Sponsorships from './Sponsorships'
import TokenIcon from './TokenIcon'
import { expiredKeys } from './expired-keys'
import AccountImplementation, { ImplementationSection } from './AccountImplementation'
import { useWalletAnchor } from './useWalletAnchor'
import './access-keys.css'

const price = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 })
const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 6 })
const balance = (amount: number) => Number.isInteger(amount) ? '$' + price.format(amount) : dollars.format(amount)

const chatName = 'Terminal Chat'

type SummaryProps = {
  name: string
  icon: LucideIcon
  type: string
  scope: string
  permission: string
  expanded: boolean
  toggle: () => void
}

function Summary({ name, icon: Icon, type, scope, permission, expanded, toggle }: SummaryProps) {
  return (
    <button className="access-grid access-summary" aria-expanded={expanded} onClick={toggle}>
      <span className="access-name"><span><Icon size={17} /></span>{name}</span>
      <span className="access-type">{type}</span>
      <span className="access-scope">{scope}</span>
      <span className="access-permission">{permission}</span>
      <ChevronRight size={15} />
    </button>
  )
}

function SignerPermission({ demo, signer }: { demo: Demo; signer: Signer }) {
  const [expanded, expand] = useState(false)
  const [removing, remove] = useState(false)
  const builtIn = builtInSigners.some(item => item.name === signer.name)
  const isOwner = signer.name === ownerSigner.name
  const policies: Preset[] = personalPresets.filter(name => isOwner || name !== 'Default Policy')
  const descriptions = policyDescriptions(demo.threshold)
  const targets = (Object.keys(demo.assignments) as Target[])
    .filter(id => id !== 'treasury' && policies.includes(demo.assignments[id].preset))
    .map(id => policyName(id) + ' (' + demo.assignments[id].preset + ')')
  return (
    <section className="access-app" aria-label={signer.name + ' permissions'}>
      <Summary name={signer.name} type={signer.type} icon={signer.type === 'Passkey' ? Fingerprint : Usb}
        scope={policies.join(', ')} permission="Sign transactions" expanded={expanded}
        toggle={() => { expand(!expanded); remove(false) }} />
      {expanded && (
        <div className="signer-details">
          {policies.map(name => (
            <div key={name}><span>{name}</span>{name === 'Default Policy' ? 'Account owner' : descriptions[name]}</div>
          ))}
          <div><span>Addresses</span>{targets.join(' · ') || 'None'}</div>
          <div><span>Expires</span>Never</div>
          {!builtIn && !removing && <button className="access-stage" onClick={() => remove(true)}>Remove signer</button>}
          {removing && (
            <div className="access-row">
              Remove {signer.name} from all policies?
              <div className="access-actions">
                <button onClick={() => remove(false)}>Cancel</button>
                <button className="access-revoke" onClick={() => demo.access.changeSigner(signer, 'Removed')}>Remove</button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function Revoke({ name, onClick }: { name?: string; onClick: () => void }) {
  return <button className="access-stage" aria-label={name ? 'Revoke ' + name : 'Revoke'} onClick={onClick}>
    <Unlink size={14} />Revoke
  </button>
}

function SpendingMeter({ token, remaining, cap }: { token: string; remaining: number; cap: number }) {
  return (
    <div className="access-meter" data-tooltip={'Daily limit in ' + token} tabIndex={0}>
      <div>{balance(remaining)} left <span>of ${price.format(cap)}</span></div>
      <div><div style={{ width: (remaining / cap) * 100 + '%' }} /></div>
    </div>
  )
}

function RevokeConfirmation({ prompt, cancel, revoke }: { prompt: string; cancel: () => void; revoke: () => void }) {
  return (
    <div className="access-row">
      {prompt}
      <div className="access-actions">
        <button onClick={cancel}>Cancel</button>
        <button className="access-revoke" onClick={revoke}>Revoke access</button>
      </div>
    </div>
  )
}

function ChatPermission({ demo }: { demo: Demo }) {
  const { limit, spent, expires, stage, credits } = demo.chat
  const remaining = Math.max(0, limit - spent)
  const ready = stage === 'ready'
  const [expanded, expand] = useState(true)
  const [revoking, setRevoking] = useState(false)

  return (
    <section className="access-app" aria-label={chatName + ' permissions'}>
      <Summary name={chatName} icon={AppWindow} type="Session" scope={accountName + ' · Base'}
        permission="Venice inference only" expanded={expanded}
        toggle={() => { expand(!expanded); setRevoking(false) }} />
      {expanded && (
        <>
          <div className="access-grid access-key">
            <span>This browser</span>
            <span>Expires {date.format(expires)}</span>
            <span className="access-count">Spent today ${spent.toFixed(2)}</span>
          </div>
          <div className="access-grid access-token">
            <span><TokenIcon icon="/brand/tokens/USDC.png" size={20} network="Base" />USDC on Base</span>
            <SpendingMeter token="USDC" remaining={remaining} cap={limit} />
          </div>
          {!revoking && (
            <div className="access-options">
              <small>${price.format(limit)} per day · ${credits.toFixed(2)} in Venice credits</small>
              <Revoke name={chatName} onClick={() => setRevoking(true)} />
              <Link className="access-stage" to={'/terminal/protocols' + (ready ? '' : '?setup=1')}>
                {ready ? 'Open chat' : 'Resume setup'} <ArrowRight size={14} />
              </Link>
            </div>
          )}
        </>
      )}
      {revoking && (
        <RevokeConfirmation prompt="Revoke Terminal Chat’s access to Venice in this browser?"
          cancel={() => setRevoking(false)} revoke={demo.revokeChat} />
      )}
    </section>
  )
}

type PermissionProps = { name: string; demo: Demo; connection: Connection }

function Permission({ name, demo, connection }: PermissionProps) {
  const navigate = useNavigate()
  const sample = name === sampleApp
  const { limit, time } = connection
  const session = connection.mode === 'session'
  const [expanded, expand] = useState(!sample)
  const key = appKey(name, time)
  const expires = time + durationDays * 86_400_000
  const staged = demo.pendingApps.has(name)
  const spent = demo.spentToday(name)
  const limits = session ? [{ token: 'USDC', remaining: Math.max(0, limit - spent), cap: limit }] : []
  if (sample) limits.push({ token: 'USDS', remaining: 100, cap: 100 })
  const [mode, setMode] = useState<'view' | 'edit' | 'revoke' | 'run'>('view')
  const error = mode === 'run' ? demo.sessionError(name) : undefined
  const [draft, setDraft] = useState('')
  const valid = validDailyLimit(draft)

  return (
    <section className="access-app" aria-label={name + ' permissions'}>
      <Summary name={name} icon={Bot} type={session ? 'Session' : 'Proposal'} scope={accountName + ' · Ethereum'}
        permission={session ? (sample ? '2 daily limits' : balance(limit) + ' per day') : 'Propose only'}
        expanded={expanded} toggle={() => { expand(!expanded); setMode('view') }} />
      {expanded && (
        <>
          <div className="access-grid access-key">
            <span>Key <code>{key.slice(0, 6)}…{key.slice(-4)}</code><Copy value={key} /></span>
            <span>Expires {date.format(expires)}</span>
            {session && <span className="access-count">Spent today ${spent.toFixed(2)}</span>}
          </div>
          {limits.map(({ token, remaining, cap }) => (
            <div className="access-grid access-token" key={token}>
              <span><img src={'/brand/tokens/' + token + '.png'} width={20} height={20} alt="" />{token}</span>
              <SpendingMeter token={token} remaining={remaining} cap={cap} />
              {!sample && (
                <button className="access-icon" aria-label="Edit limit" data-tooltip="Edit daily limit"
                  onClick={() => { setDraft(String(limit)); setMode('edit') }}><Pencil /></button>
              )}
            </div>
          ))}
          {mode === 'view' && (
            <div className="access-options">
              <small>{session ? 'Network fees count toward this key’s daily USDC limit.' : 'Every proposal needs your signature.'}</small>
              <Revoke onClick={() => setMode('revoke')} />
              {session && <button className="access-stage" onClick={() => setMode('run')}>Run session</button>}
              <button className="access-stage" onClick={() => {
                if (demo.openAppProposal(name)) navigate('/terminal/activity?proposed=1')
              }}>
                {staged ? 'View proposal' : 'Propose transaction'} <ArrowRight size={14} />
              </button>
            </div>
          )}
        </>
      )}
      {mode === 'run' && (
        <div className="access-row">
          <div>
            Simulate {name} sending 5 USDC from {accountName} to tempoflavoredethereum.eth on Mainnet
            <small>
              {error || 'Network fees · ' + demo.sessionFee(name)}
            </small>
          </div>
          <div className="access-actions">
            <button onClick={() => setMode('view')}>Cancel</button>
            <button className="access-save" disabled={!!error} onClick={() => {
              if (demo.runSession(name)) navigate('/terminal/activity?history=1')
            }}>Run demo</button>
          </div>
        </div>
      )}
      {mode === 'edit' && (
        <form className="access-row" onSubmit={event => {
          event.preventDefault()
          if (!valid) return
          if (Number(draft) !== limit) demo.access.save(name, 'Limit changed', Number(draft))
          setMode('view')
        }}>
          <label>
            Daily limit in USDC, including network fees
            <input autoFocus inputMode="decimal" value={draft} maxLength={16}
              onChange={event => setDraft(event.target.value.replace(',', '.'))} />
            {!valid && <small>Use a positive amount with up to six decimals.</small>}
          </label>
          <div className="access-actions">
            <button type="button" onClick={() => setMode('view')}>Cancel</button>
            <button className="access-save" disabled={!valid}>Save limit</button>
          </div>
        </form>
      )}
      {mode === 'revoke' && (
        <RevokeConfirmation prompt={'Revoke ' + name + '’s access to this wallet?'}
          cancel={() => setMode('view')} revoke={() => demo.access.save(name, 'Revoked', limit)} />
      )}
    </section>
  )
}

function Keys({ demo }: { demo: Demo }) {
  const { access } = demo
  const [view, setView] = useState<'Active' | 'Expired'>('Active')
  const connections = [...access.active].reverse()
  return (
    <section className="key-section" aria-labelledby="keys-heading">
      <div className="key-heading">
        <div className="policy-heading">
          <h2 id="keys-heading">Keys</h2>
          <Selector name="Key views" options={['Active', 'Expired']} value={view} select={setView} />
        </div>
        <NewKey demo={demo} onOpen={() => setView('Active')} />
      </div>
      {view === 'Expired'
        ? <ChangeLog changes={expiredKeys(demo)} name="Expired keys" empty="No expired keys" icon={KeyRound} />
        : <>
          <div className="portfolio-panel access-list">
            <div className="access-grid access-head" aria-hidden="true">
              <span>Key</span><span>Type</span><span>Scope</span><span>Permissions</span>
            </div>
            {[...access.signers.values()].map(signer => (
              <SignerPermission key={signer.name} signer={signer} demo={demo} />
            ))}
            {demo.chat.active && <ChatPermission demo={demo} />}
            {connections.map(([name, connection]) => (
              <Permission key={name} name={name} connection={connection} demo={demo} />
            ))}
          </div>
          {!connections.length && !demo.chat.active && <AgentServices />}
        </>}
    </section>
  )
}

function ChangeLog({ changes, name, empty, icon: Icon }: {
  changes: Demo['policyChanges']; name: string; empty: string; icon: LucideIcon
}) {
  if (!changes.length) return <p className="portfolio-panel access-empty">{empty}</p>
  return (
    <ol className="portfolio-panel access-card" aria-label={name}>
      {changes.map((change, index) => (
        <li className="access-row" key={index}>
          <Icon size={19} />
          <div>
            <strong>{change.name}</strong>
            <small>{change.detail}</small>
          </div>
          <time className="access-status" dateTime={new Date(change.time).toISOString()}>
            {new Date(change.time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
          </time>
        </li>
      ))}
    </ol>
  )
}

function Policies({ demo }: { demo: Demo }) {
  const [params, setParams] = useSearchParams()
  const selection = usePolicySelection(demo, params.get('policy') === 'escalating')
  const { target } = selection
  const view = params.has('history') ? 'History' : 'Active'
  const history = demo.policyChanges.filter(change => change.name === policyName(target) ||
    (demo.assignments[target].preset === 'Escalating' && change.name.startsWith('Escalating ·')))
  useWalletAnchor('account-policy', 'start', view !== 'Active')
  useWalletAnchor('treasury-policy', 'center')

  return (
    <section id="account-policy" tabIndex={-1} className="key-section" aria-labelledby="account-policy-heading">
      <div className="key-heading">
        <div className="policy-heading">
          <h3 id="account-policy-heading">Policies</h3>
          {view === 'Active' && selection.privatePolicy && <Draft topic="privatePolicy" />}
        </div>
        <Selector name="Policy views" options={['Active', 'History']} value={view}
          select={next => setParams(next === 'Active' ? {} : { history: '1' }, { replace: true })} />
      </div>
      {view === 'Active' && <CurrentPolicy demo={demo} selection={selection} />}
      {view === 'History' && <ChangeLog changes={history} name="Policy history" empty="No past policies" icon={ShieldCheck} />}
    </section>
  )
}

export default function AccessKeys({ demo }: { demo: Demo }) {
  const [params] = useSearchParams()
  useWalletAnchor('account-implementation', 'start')
  useWalletAnchor('sponsorships', 'start', params.has('sponsorships'))

  return (
    <>
      <section className="security-account" aria-label="Account details">
        <dl className="portfolio-panel wallet-details">
          <div>
            <dt>Account address</dt>
            <dd><code>{demo.account.address}</code><Copy value={demo.account.address} /></dd>
          </div>
          <AccountImplementation demo={demo} />
        </dl>
      </section>
      <Keys demo={demo} />
      <ImplementationSection demo={demo}>
        <Policies demo={demo} />
      </ImplementationSection>
      {demo.accountId === 'personal' && <section className="key-section" id="sponsorships" tabIndex={-1} aria-labelledby="sponsorships-heading">
        <div className="key-heading"><h2 id="sponsorships-heading">Sponsorships</h2></div>
        <Sponsorships demo={demo} />
        {demo.sponsorshipChanges.length > 0 && <>
          <h3 className="sponsorship-log">Sponsorship history</h3>
          <ChangeLog changes={demo.sponsorshipChanges} name="Sponsorship history" empty="" icon={ShieldCheck} />
        </>}
      </section>}
    </>
  )
}
