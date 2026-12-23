import { useEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, ChevronRight, CircleCheck, Info, Laptop, MapPin } from 'lucide-react'
import { agents, defaultLimit, demoCode, durationDays, type AgentAccess } from './useAgentAccess'
import { accountAddress, accountName, usd } from './wallet-data'
import './device-authorization.css'

function Note({ text }: { text: string }) {
  return <button aria-label={text} data-tooltip={text}><Info size={14} /></button>
}

export default function DeviceAuthorization({ access, total }: { access: AgentAccess; total: number }) {
  const [params] = useSearchParams()
  const agent = agents.find(item => item.name === params.get('agent')) ?? agents[0]
  const approved = access.active.has(agent.name)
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
              Only approve a request you started on your own device. Make sure the codes match.
              In this demo, <strong>{agent.name}</strong> gets access to your simulated wallet.
            </p>
            <div className="device-code" role="img" aria-label={'Demo code ' + demoCode}>
              {[...demoCode].map((letter, index) => letter === '-'
                ? <i key={index} />
                : <span key={index}>{letter}</span>)}
            </div>
            <section className="device-permissions">
              This app will be able to
              <ul>
                <li><CircleCheck />View your balance and activity</li>
                <li><CircleCheck />Spend ${defaultLimit} <img src="/brand/tokens/USDC.png" alt="USDC" /> per day</li>
                <li><CircleCheck />Prepay for services
                  <Note text="Advance payments count toward the daily limit." />
                </li>
              </ul>
              <div>Expires in <strong>{durationDays} days</strong>
                <Note text="You can revoke access sooner from Agents. Closing this tab also clears the demo." />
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
            <button className="device-approve" onClick={() => access.save(agent.name, 'Connected', defaultLimit)}>
              Approve
            </button>
          </>
        )}
        <Link replace to="/wallet/agents">{approved ? 'Back to agents' : 'Cancel'}</Link>
      </div>
    </main>
  )
}
