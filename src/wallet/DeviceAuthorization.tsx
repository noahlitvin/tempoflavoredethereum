import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, ChevronRight, CircleCheck, Info, Laptop, MapPin } from 'lucide-react'
import { agents, defaultLimit, demoCode, durationDays, validDailyLimit, type AgentAccess, type KeyMode } from './useAgentAccess'
import { accountAddress, accountName, usd } from './wallet-data'
import './device-authorization.css'

function Note({ text }: { text: string }) {
  return <button aria-label={text} data-tooltip={text}><Info size={14} /></button>
}

export default function DeviceAuthorization({ access, total, frames }: { access: AgentAccess; total: number; frames: boolean }) {
  const [params] = useSearchParams()
  const agent = agents.find(item => item.name === params.get('agent')) ?? agents[0]
  const approved = access.active.has(agent.name)
  const [mode, setMode] = useState<KeyMode>('propose')
  const [limit, setLimit] = useState(String(defaultLimit))
  const valid = mode === 'propose' || validDailyLimit(limit)
  const Icon = approved ? Check : Laptop
  const title = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    window.scrollTo(0, 0)
    title.current?.focus({ preventScroll: true })
  }, [approved])

  return (
    <main className="device-auth">
      <div className={approved ? 'device-success' : undefined}>
        <div className="device-icon"><Icon size={24} strokeWidth={1.6} /></div>
        <h1 tabIndex={-1} ref={title}>{approved ? 'Authorization successful' : 'Authorize a device'}</h1>
        {approved ? (
          <p>You can close this tab.</p>
        ) : (
          <>
            <p className="device-copy">
              Check that this code matches the one on your device before granting <strong>{agent.name}</strong> demo access.
            </p>
            <div className="device-code" role="img" aria-label={'Demo code ' + demoCode}>
              {[...demoCode].map((letter, index) => letter === '-'
                ? <i key={index} />
                : <span key={index}>{letter}</span>)}
            </div>
            <div className="device-modes" role="group" aria-label="Key permissions">
              <button aria-pressed={mode === 'propose'} onClick={() => setMode('propose')}>Propose only</button>
              <button aria-pressed={mode === 'session'} onClick={() => setMode('session')}>Daily limit</button>
            </div>
            <section className="device-permissions" aria-live="polite">
              {mode === 'session' ? 'Session key' : 'Proposal key'} · {accountName}
              <ul>
                <li><CircleCheck />View your balance and activity</li>
                <li><CircleCheck />Propose transactions for your review</li>
                {mode === 'session'
                  ? <li><CircleCheck />{frames ? 'Pay within the daily limit using the ' + agent.name + ' sponsor for fees' : 'Pay within the daily limit, including USDC network fees'}</li>
                  : <li><CircleCheck />Require your signature for every payment</li>}
              </ul>
              {mode === 'session' && (
                <label className="device-cap">
                  Daily limit in USDC
                  <input inputMode="decimal" maxLength={16} value={limit} aria-invalid={!valid}
                    onChange={event => setLimit(event.target.value.replace(',', '.'))} />
                  {!valid && <small>Use a positive amount with up to six decimals.</small>}
                </label>
              )}
              <div>Expires in <strong>{durationDays} days</strong>
                <Note text="You can revoke access sooner from Security. Closing this tab also clears the demo." />
              </div>
            </section>
            <details className="device-account">
              <summary>{accountName}<span>{usd(total)}</span><ChevronRight size={16} /></summary>
              <code>{accountAddress}</code>
            </details>
            <div className="device-details">
              <div><Laptop />Demo laptop</div>
              <div><MapPin />New York, US · Just now</div>
            </div>
            <button className="device-approve" disabled={!valid} onClick={() => access.save(agent.name, 'Connected', Number(limit), mode, frames ? 'sponsor' : 'usdc')}>
              Approve
            </button>
          </>
        )}
        <Link replace to="/terminal/security">{approved ? 'Back to Security' : 'Cancel'}</Link>
      </div>
    </main>
  )
}
