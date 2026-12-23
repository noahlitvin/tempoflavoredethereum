import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Bot, Fingerprint, Pencil, Unlink } from 'lucide-react'
import { Copy } from '../shared'
import { appKey, durationDays, sampleApp, validDailyLimit, type AgentAccess, type Connection } from './useAgentAccess'
import type { Demo } from './AccountMark'
import KeySigners from './KeySigners'
import './access-keys.css'

const price = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 })
const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })

function describeChange(change: AgentAccess['changes'][number] | AgentAccess['signerChanges'][number]) {
  if ('type' in change) return change.action + ' · ' + change.type
  if (change.action === 'Revoked') return change.action
  const limits = change.name === sampleApp ? '2 limits' : price.format(change.limit) + ' USDC per day'
  return change.action + ' · ' + (change.mode === 'propose' ? 'Propose only' : limits)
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
  const staged = demo.staged.some(request => request.app === name)
  const spent = demo.spentToday(name)
  const limits = session ? [{ token: 'USDC', remaining: Math.max(0, limit - spent), cap: limit }] : []
  if (sample) limits.push({ token: 'USDS', remaining: 100, cap: 100 })
  const [mode, setMode] = useState<'view' | 'edit' | 'revoke' | 'run'>('view')
  const error = mode === 'run' ? demo.sessionError(name) : undefined
  const [draft, setDraft] = useState('')
  const valid = validDailyLimit(draft)

  return (
    <section className="access-app" aria-label={name + ' permissions'}>
      <div className={'access-summary' + (expanded ? ' expanded' : '')}>
        <button className="access-grid" aria-expanded={expanded} onClick={() => { expand(!expanded); setMode('view') }}>
          <span className="access-name"><span aria-hidden="true">{name[0]}</span>{name}</span>
          <span className="access-site">{session ? 'Daily limit' : 'Propose only'}</span>
          <span className="access-spent">{session ? <><small>Spent </small>${spent.toFixed(2)}</> : '—'}</span>
          <span className="access-limit">{session ? (sample ? '2 limits' : '$' + price.format(limits[0].remaining)) : '—'}</span>
        </button>
        <button className="access-icon" aria-label="Revoke" data-tooltip="Revoke access"
          onClick={() => setMode('revoke')}><Unlink /></button>
      </div>
      {expanded && (
        <>
          <div className="access-grid access-key">
            <span>Key <code>{key.slice(0, 6)}…{key.slice(-4)}</code><Copy value={key} /></span>
            <span>Expires {date.format(expires)}</span>
            <span className="access-count">{session ? 'Session key' : 'Proposal key'}</span>
          </div>
          {limits.map(({ token, remaining, cap }) => (
            <div className="access-grid access-token" key={token}>
              <span><img src={'/brand/tokens/' + token + '.png'} width={20} height={20} alt="" />{token}</span>
              <div className="access-meter" data-tooltip={'Daily limit in ' + token} tabIndex={0}>
                <div>${price.format(remaining)} <span>of ${price.format(cap)}</span></div>
                <div><div style={{ width: (remaining / cap) * 100 + '%' }} /></div>
              </div>
              {!sample && (
                <button className="access-icon" aria-label="Edit limit" data-tooltip="Edit daily limit"
                  onClick={() => { setDraft(String(limit)); setMode('edit') }}><Pencil /></button>
              )}
            </div>
          ))}
          {mode === 'view' && (
            <div className="access-options">
              <small>{session ? 'Automatic payments require access to the Fee account.' : 'Every proposal needs your signature.'}</small>
              {session && <button className="access-stage" onClick={() => setMode('run')}>Run session</button>}
              <button className="access-stage" onClick={() => {
                if (!staged) demo.stage(name)
                navigate('/terminal/activity?proposed=1')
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
            Simulate {name} sending 5 USDC to tempoflavoredethereum.eth on Mainnet
            <small>
              {error || 'Network fee · ' + demo.sessionFee(name)}
              {error && !demo.policy.agents && <> <Link to="/terminal/settings">Fee settings</Link></>}
            </small>
            {!error && demo.privatePolicy && <small>A shared fee payer can link your accounts.</small>}
          </div>
          <div className="access-actions">
            <button onClick={() => setMode('view')}>Cancel</button>
            <button className="access-save" disabled={!!error} onClick={() => {
              if (demo.runSession(name)) navigate('/terminal/activity')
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
            Daily limit in USDC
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
        <div className="access-row">
          Revoke {name}’s access to this wallet?
          <div className="access-actions">
            <button onClick={() => setMode('view')}>Cancel</button>
            <button className="access-revoke" onClick={() => demo.access.save(name, 'Revoked', limit)}>Revoke access</button>
          </div>
        </div>
      )}
    </section>
  )
}

export default function AccessKeys({ history, access, demo }: { history: boolean; access: AgentAccess; demo: Demo }) {
  const personal = demo.scope === 'all' || demo.scope === 'personal'
  if (!history) return (
    <>
      <KeySigners demo={demo} />
      {personal && access.active.size > 0 && (
        <section className="key-section">
          <h2>App keys <span>Personal</span></h2>
          <div className="portfolio-panel access-list">
            <div className="access-grid access-head" aria-hidden="true">
              <span>App</span><span>Permission</span><span>Spent today</span><span>Limit left</span><span>Actions</span>
            </div>
            {[...access.active].toReversed().map(([name, connection]) => (
              <Permission key={name} name={name} connection={connection} demo={demo} />
            ))}
          </div>
        </section>
      )}
    </>
  )
  const changes = [...access.changes, ...access.signerChanges].sort((a, b) => b.time - a.time)
  if (!personal || !changes.length) return <p className="wallet-empty">No key activity yet</p>
  return (
    <ol className="portfolio-panel access-card" aria-label="Key history">
      {changes.map((change, index) => (
        <li className="access-row" key={index}>
          {'type' in change ? <Fingerprint size={19} /> : <Bot size={19} />}
          <div>
            <strong>{change.name}</strong>
            <small>{describeChange(change)}</small>
          </div>
          <time className="access-status" dateTime={new Date(change.time).toISOString()}>
            {new Date(change.time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
          </time>
        </li>
      ))}
    </ol>
  )
}
