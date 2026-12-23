import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Bot, Pencil, Unlink } from 'lucide-react'
import { Copy } from '../shared'
import { appKey, durationDays, sampleApp, type AgentAccess } from './useAgentAccess'
import type { useDemoWallet } from './useDemoWallet'
import './access-keys.css'

type Save = AgentAccess['save']
type Demo = ReturnType<typeof useDemoWallet>

function daily(limit: number) {
  return limit.toLocaleString('en-US', { maximumFractionDigits: 6 }) + ' USDC per day'
}

const price = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 })
const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })

type PermissionProps = { name: string; limit: number; time: number; save: Save; demo: Demo }

function Permission({ name, limit, time, save, demo }: PermissionProps) {
  const navigate = useNavigate()
  const sample = name === sampleApp
  const [expanded, expand] = useState(!sample)
  const key = appKey(name, time)
  const expires = time + durationDays * 86_400_000
  const staged = demo.staged.some(request => request.app === name)
  const spent = demo.spentToday(name)
  const limits = [{ token: 'USDC', remaining: Math.max(0, limit - spent), cap: limit }]
  if (sample) limits.push({ token: 'USDS', remaining: 100, cap: 100 })
  const [mode, setMode] = useState<'view' | 'edit' | 'revoke'>('view')
  const [draft, setDraft] = useState('')
  const valid = /^\d*\.?\d{0,6}$/.test(draft) && Number(draft) > 0 && Number(draft) * 1e6 <= Number.MAX_SAFE_INTEGER

  return (
    <section className="access-app" aria-label={name + ' permissions'}>
      <div className={'access-summary' + (expanded ? ' expanded' : '')}>
        <button className="access-grid" aria-expanded={expanded} onClick={() => expand(!expanded)}>
          <span className="access-name"><span aria-hidden="true">{name[0]}</span>{name}</span>
          <span className="access-site">{sample ? 'Authorized outside this wallet' : 'Demo connection'}</span>
          <span className="access-spent"><small>Spent </small>${spent.toFixed(2)}</span>
          <span>{limits.length === 1 ? '1 limit' : limits.length + ' limits'}</span>
        </button>
        <button className="access-icon" aria-label="Revoke" data-tooltip="Revoke access"
          onClick={() => setMode('revoke')}><Unlink /></button>
      </div>
      {expanded && (
        <>
          <div className="access-grid access-key">
            <span>Key <code>{key.slice(0, 6)}…{key.slice(-4)}</code><Copy value={key} /></span>
            <span>Expires {date.format(expires)}</span>
            <span className="access-count">{limits.length === 1 ? '1 asset' : limits.length + ' assets'}</span>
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
            <button className="access-stage" onClick={() => {
              if (!staged) demo.stage(name)
              navigate('/terminal/activity?proposed=1')
            }}>
              {staged ? 'View proposal' : 'Propose transaction'} <ArrowRight size={14} />
            </button>
          )}
        </>
      )}
      {mode === 'edit' && (
        <form className="access-row" onSubmit={event => {
          event.preventDefault()
          if (!valid) return
          if (Number(draft) !== limit) save(name, 'Limit changed', Number(draft))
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
            <button className="access-revoke" onClick={() => save(name, 'Revoked', limit)}>Revoke access</button>
          </div>
        </div>
      )}
    </section>
  )
}

export default function AccessKeys({ history, access, demo }: { history: boolean; access: AgentAccess; demo: Demo }) {
  if (!history) return (
    <div className="portfolio-panel access-list">
      <div className="access-grid access-head" aria-hidden="true">
        <span>App</span><span>Site</span><span>Spent</span><span>Limit left</span><span>Actions</span>
      </div>
      {[...access.active].toReversed().map(([name, connection]) => (
        <Permission key={name} name={name} {...connection} save={access.save} demo={demo} />
      ))}
    </div>
  )
  const { changes } = access
  if (!changes.length) return <p className="wallet-empty">No app activity yet</p>
  return (
    <ol className="portfolio-panel access-card" aria-label="App history">
      {changes.toReversed().map(({ name, action, limit, time }, index) => (
        <li className="access-row" key={index}>
          <Bot size={19} />
          <div>
            <strong>{name}</strong>
            <small>{action}{action !== 'Revoked' && (name === sampleApp ? ' · 2 limits' : ' · ' + daily(limit))}</small>
          </div>
          <time className="access-status" dateTime={new Date(time).toISOString()}>
            {new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
          </time>
        </li>
      ))}
    </ol>
  )
}
