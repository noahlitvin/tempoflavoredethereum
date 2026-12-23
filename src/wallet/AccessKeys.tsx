import { useState } from 'react'
import { Bot, Plus } from 'lucide-react'
import ConnectApp, { agents } from './ConnectApp'
import './access-keys.css'

const storageKey = 'ethereum.demo-access.v1'
const defaultLimit = 25
type Change = { name: string; action: 'Connected' | 'Limit changed' | 'Revoked'; limit: number; time: number }
type Save = (name: string, action: Change['action'], limit: number) => void

function readChanges(): Change[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || '[]')
    // Earlier previews stored one numeric limit without a connection.
    if (Array.isArray(saved)) return saved.filter(event =>
      agents.some(agent => agent.name === event?.name) &&
      ['Connected', 'Limit changed', 'Revoked'].includes(event.action) &&
      Number.isFinite(event.limit) && event.limit > 0 && Number.isFinite(event.time))
  } catch {
    // Keep the demo usable when storage is unavailable.
  }
  return []
}

function daily(limit: number) {
  return limit.toLocaleString('en-US', { maximumFractionDigits: 6 }) + ' USDC per day'
}

function Permission({ name, limit, save }: { name: string; limit: number; save: Save }) {
  const [mode, setMode] = useState<'view' | 'edit' | 'revoke'>('view')
  const [draft, setDraft] = useState('')
  const valid = /^\d*\.?\d{0,6}$/.test(draft) && Number(draft) > 0 && Number(draft) * 1e6 <= Number.MAX_SAFE_INTEGER

  return (
    <section className="portfolio-panel access-card" aria-label={name + ' permissions'}>
      <div className="access-row">
        <Bot size={19} />
        <strong>{name}</strong>
        <span className="access-status">Demo connection</span>
      </div>
      {mode === 'view' && (
        <div className="access-row">
          <img width="22" height="22" src="/brand/tokens/USDC.png" alt="" />
          <span className="access-limit">{daily(limit)}</span>
          <div className="access-actions">
            <button onClick={() => { setDraft(String(limit)); setMode('edit') }}>Edit limit</button>
            <button onClick={() => setMode('revoke')}>Revoke</button>
          </div>
        </div>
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
          Revoke {name}’s permission to spend USDC?
          <div className="access-actions">
            <button onClick={() => setMode('view')}>Cancel</button>
            <button className="access-revoke" onClick={() => save(name, 'Revoked', limit)}>Revoke access</button>
          </div>
        </div>
      )}
    </section>
  )
}

function Connections({ changes, save }: { changes: Change[]; save: Save }) {
  const [adding, setAdding] = useState(false)
  const active = new Map<string, number>()
  for (const { name, action, limit } of changes) {
    if (action === 'Revoked') active.delete(name)
    else active.set(name, limit)
  }
  const available = agents.filter(agent => !active.has(agent.name))
  if (!active.size || adding) return (
    <ConnectApp available={available} cancel={active.size ? () => setAdding(false) : undefined}
      connect={name => {
        save(name, 'Connected', defaultLimit)
        setAdding(false)
      }} />
  )
  return (
    <div className="access-list">
      {[...active].map(([name, limit]) => <Permission key={name} name={name} limit={limit} save={save} />)}
      {available.length > 0 && (
        <button className="access-another" onClick={() => setAdding(true)}>
          <Plus size={15} />Connect another agent
        </button>
      )}
    </div>
  )
}

export default function AccessKeys({ history }: { history: boolean }) {
  const [changes, setChanges] = useState(readChanges)

  const save: Save = (name, action, limit) => {
    const next = [...changes, { name, action, limit, time: Date.now() }]
    setChanges(next)
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // Changes still apply in memory.
    }
  }

  if (!history) return <Connections changes={changes} save={save} />
  if (!changes.length) return <p className="wallet-empty">No agent activity yet</p>
  return (
    <ol className="portfolio-panel access-card" aria-label="Agent history">
      {changes.toReversed().map(({ name, action, limit, time }, index) => (
        <li className="access-row" key={index}>
          <Bot size={19} />
          <div>
            <strong>{name}</strong>
            <small>{action}{action !== 'Revoked' && ' · ' + daily(limit)}</small>
          </div>
          <time className="access-status" dateTime={new Date(time).toISOString()}>
            {new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
          </time>
        </li>
      ))}
    </ol>
  )
}
