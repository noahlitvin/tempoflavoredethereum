import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { ScanEye, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import { updateSimulation } from './exploration'
import './wallet-action.css'
import './explore-account.css'

export default function ExploreAccount({ compact, onOpen }: { compact?: boolean; onOpen?: () => void }) {
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [value, change] = useState('')
  const [error, setError] = useState('')
  const [progress, setProgress] = useState('')
  const request = useRef(0)
  const label = compact ? 'Explore another account' : 'Explore any account'

  async function explore() {
    if (!value.trim() || progress) return
    const id = ++request.current
    setError('')
    setProgress('Checking account…')
    try {
      const { resolveAccount, loadAccount } = await import('./explore-data')
      const account = await resolveAccount(value.trim())
      if (request.current !== id || !dialog.current?.open) return
      setProgress('Loading mainnet balances…')
      const snapshot = await loadAccount(account.address)
      if (request.current !== id || !dialog.current?.open) return
      dialog.current.close()
      updateSimulation({ ...account, ...snapshot, start: Date.now(), staged: [], changes: [] })
      navigate('/terminal')
    } catch (e) {
      if (request.current === id) setError(e instanceof Error ? e.message : 'Unable to load account. Try again.')
    } finally {
      if (request.current === id) setProgress('')
    }
  }

  return (
    <>
      <button type="button" className={compact ? 'explore-another' : 'explore-account'} aria-haspopup="dialog"
        onClick={() => {
          onOpen?.()
          change('')
          setError('')
          openDialog(dialog.current)
          input.current?.focus()
        }}>
        <ScanEye size={compact ? 17 : 14} className={compact ? 'account-mark' : undefined} aria-hidden="true" />
        {compact ? label : <span>{label}</span>}
      </button>
      {createPortal(
        <dialog className="wallet-action explore-dialog" ref={dialog} aria-labelledby="explore-title"
          onClose={() => { request.current++; setProgress('') }}
          onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
          <form onSubmit={e => { e.preventDefault(); void explore() }}>
            <header>
              <h2 id="explore-title">{label}</h2>
              <button type="button" className="icon" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
            </header>
            <label className="wa-field">
              Ethereum address or ENS name
              <input ref={input} value={value} readOnly={!!progress} autoComplete="off" autoCapitalize="none"
                placeholder="0x… or name.eth" maxLength={255} spellCheck={false}
                onChange={e => { change(e.target.value); setError('') }} />
            </label>
            {error ? <div role="alert" className="wa-error">{error}</div> :
              <p>View public balances and activity on Ethereum. Transactions stay in this simulation. No wallet connection or signature required.</p>}
            <button className="btn wa-submit" disabled={!value.trim() || !!progress} aria-live="polite">
              {progress || 'Start simulation'}
            </button>
          </form>
        </dialog>, document.body)}
    </>
  )
}
