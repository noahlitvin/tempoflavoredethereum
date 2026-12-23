import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Link, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { openDialog } from '../openDialog'
import { agents, demoCode } from './useAgentAccess'
import { accountName } from './wallet-data'
import './connect-app.css'

const prompt = 'Simulate proposing a payment from ' + accountName + ' using fake data only.'

type Props = {
  available: typeof agents
  cancel?: () => void
}

export default function ConnectApp({ available, cancel }: Props) {
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const [selected, select] = useState(available[0])
  const [copied, setCopied] = useState(false)
  const CopyIcon = copied ? Check : Copy

  useEffect(() => openDialog(dialog.current), [])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  const text = selected.command ? '"' + prompt + '"' : prompt
  const copyLabel = selected.command ? 'Copy command' : 'Copy prompt'
  async function copy() {
    const value = selected.command ? selected.command + ' ' + text : text
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
    } catch {
      window.prompt(copyLabel, value)
    }
  }

  const content = (
    <div>
      {cancel && <>
        <button className="connect-close" aria-label="Close" onClick={() => dialog.current?.close()}><X size={16} /></button>
        <div className="connect-icon"><Link size={22} strokeWidth={1.55} /></div>
      </>}
      <h2 id="connect-title">{cancel ? 'New key' : 'Create your first key'}</h2>
      <p>Pick an app for {accountName}. Try the demo to choose what its key can do.</p>
      <div className="connect-console">
        <div className="connect-tabs" role="group" aria-label="App">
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
            {selected.command && <span>{selected.command}</span>} <span>{text}</span>
          </code>
          <button aria-label="Copy to clipboard" onClick={copy}><CopyIcon size={15} /></button>
        </div>
      </div>
      <button className="connect-copy" onClick={copy} aria-live="polite">
        <CopyIcon size={15} />{copied ? 'Copied' : copyLabel}
      </button>
      <div className="connect-demo">
        <button onClick={() => navigate('/terminal/device?agent=' + encodeURIComponent(selected.name))}>Try demo</button>
        <span>{demoCode}</span>
        {cancel && <button onClick={() => dialog.current?.close()}>Cancel</button>}
      </div>
    </div>
  )
  if (!cancel) return <section className="portfolio-panel connect-app" aria-labelledby="connect-title">{content}</section>
  return (
    <dialog ref={dialog} className="connect-app" aria-labelledby="connect-title" onClose={cancel}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}>
      {content}
    </dialog>
  )
}
