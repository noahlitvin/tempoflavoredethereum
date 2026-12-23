import { useState } from 'react'
import { Bot, KeyRound } from 'lucide-react'
import './access-keys.css'

const storageKey = 'ethereum.demo-access.v1'
const defaultLimit = 25

function readLimit(): number | null {
  try {
    const saved = sessionStorage.getItem(storageKey)
    if (saved === 'null') return null
    if (saved && Number.isFinite(Number(saved)) && Number(saved) > 0) return Number(saved)
  } catch {
    // Keep the demo usable when storage is unavailable.
  }
  return defaultLimit
}

export default function AccessKeys() {
  const [limit, setLimit] = useState(readLimit)
  const [mode, setMode] = useState<'view' | 'edit' | 'revoke'>('view')
  const [draft, setDraft] = useState('')
  const valid = /^\d*\.?\d{0,6}$/.test(draft) && Number(draft) > 0 && Number(draft) * 1e6 <= Number.MAX_SAFE_INTEGER

  function save(next: number | null) {
    setLimit(next)
    setMode('view')
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // Changes still apply in memory.
    }
  }

  return (
    <section className="access-keys">
      <h1>Access keys</h1>
      <div className="access-card">
        {limit === null ? (
          <div className="access-row">
            <KeyRound size={18} />
            <span role="status">No active access keys</span>
            <button onClick={() => save(defaultLimit)}>Restore demo agent</button>
          </div>
        ) : (
          <>
            <div className="access-row">
              <Bot size={19} />
              <strong>Demo agent</strong>
              <span className="access-status">Active</span>
            </div>
            {mode === 'view' && (
              <div className="access-row">
                <img width="22" height="22" src="/brand/tokens/USDC.png" alt="" />
                <span className="access-limit">{limit.toLocaleString('en-US', { maximumFractionDigits: 6 })} USDC per day</span>
                <div className="access-actions">
                  <button onClick={() => { setDraft(String(limit)); setMode('edit') }}>Edit limit</button>
                  <button onClick={() => setMode('revoke')}>Revoke</button>
                </div>
              </div>
            )}
            {mode === 'edit' && (
              <form className="access-row" onSubmit={event => {
                event.preventDefault()
                if (valid) save(Number(draft))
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
                Revoke the demo agent’s permission to spend USDC?
                <div className="access-actions">
                  <button onClick={() => setMode('view')}>Cancel</button>
                  <button className="access-revoke" onClick={() => save(null)}>Revoke access</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
