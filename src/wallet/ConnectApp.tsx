import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import './connect-app.css'

export const agents = [
  { name: 'Claude', command: 'claude' },
  { name: 'Amp', command: 'amp -x' },
  { name: 'Codex', command: 'codex' },
  { name: 'OpenCode', command: 'opencode run' },
  { name: 'Cursor', command: 'agent' },
]
const prompt = '"Simulate a 25 USDC daily limit with fake data only."'

type Props = {
  available: typeof agents
  connect: (name: string) => void
  cancel?: () => void
}

export default function ConnectApp({ available, connect, cancel }: Props) {
  const [selected, select] = useState(available[0])
  const [copied, setCopied] = useState(false)
  const CopyIcon = copied ? Check : Copy

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function copy() {
    const value = selected.command + ' ' + prompt
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
    } catch {
      window.prompt('Copy this demo command', value)
    }
  }

  return (
    <section className="portfolio-panel connect-app" aria-labelledby="connect-title">
      <div>
        <h2 id="connect-title">{cancel ? 'Connect another agent' : 'Connect your first agent'}</h2>
        <p>Pick an agent to try a spending limit with demo data. Your wallet stays disconnected.</p>
        <div className="connect-console">
          <div className="connect-tabs" role="group" aria-label="Agent">
            {available.map(agent => (
              <button
                key={agent.name}
                aria-pressed={selected === agent}
                onClick={() => {
                  select(agent)
                  setCopied(false)
                }}
              >
                {agent.name}
              </button>
            ))}
          </div>
          <div className="connect-command">
            <code aria-live="polite">
              <span>{selected.command}</span> <span>{prompt}</span>
            </code>
            <button aria-label="Copy to clipboard" onClick={copy}><CopyIcon size={15} /></button>
          </div>
        </div>
        <button className="connect-copy" onClick={copy} aria-live="polite">
          <CopyIcon size={15} />{copied ? 'Copied' : 'Copy command'}
        </button>
        <div className="connect-demo">
          <button onClick={() => connect(selected.name)}>Try demo</button>
          {cancel && <button onClick={cancel}>Cancel</button>}
        </div>
      </div>
    </section>
  )
}
