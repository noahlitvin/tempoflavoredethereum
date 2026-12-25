import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Bot, ChevronRight, Fingerprint, Plus, Usb, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { openDialog } from '../openDialog'
import type { Demo } from './AccountMark'
import ConnectApp from './ConnectApp'
import { agents, type Signer } from './useAgentAccess'
import './new-key.css'

const choices = [
  { name: 'Passkey', Icon: Fingerprint, detail: 'Approve transactions with your device.' },
  { name: 'Hardware wallet', Icon: Usb, detail: 'Sign with a dedicated device.' },
  { name: 'Session key', Icon: Bot, detail: 'Let an app propose or spend within limits.' },
] as const

function KeyPicker({ demo, connect, close, initialType }: {
  demo: Demo; connect?: () => void; close: () => void; initialType?: Signer['type']
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [type, setType] = useState(initialType)
  const [name, setName] = useState('')
  const trimmed = name.trim()
  const duplicate = [...demo.access.signers.keys()].some(existing => existing.toLowerCase() === trimmed.toLowerCase())
  const valid = trimmed.length > 0 && trimmed.length <= 32 && !duplicate
  useEffect(() => openDialog(dialog.current), [])

  return (
    <dialog className="wallet-action new-key-dialog" ref={dialog} aria-labelledby="new-key-title" onClose={close}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}>
      <form onSubmit={event => {
        event.preventDefault()
        if (!type || !valid) return
        demo.access.changeSigner({ name: trimmed, type }, 'Added')
        dialog.current?.close()
      }}>
        <header>
          {type && <button className="icon" type="button" aria-label="Back" onClick={() => {
            setName('')
            setType(undefined)
            dialog.current?.focus()
          }}><ArrowLeft size={18} /></button>}
          <h2 id="new-key-title">New key</h2>
          {type && <span>{type}</span>}
          <button className="icon" type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X size={18} /></button>
        </header>
        {type ? <>
          <label className="wa-field">
            Signer name
            <input autoFocus required autoComplete="off" maxLength={32} value={name} onChange={event => setName(event.target.value)}
              placeholder={type === 'Passkey' ? 'iPhone' : 'Backup Ledger'} aria-invalid={duplicate} />
          </label>
          {duplicate && <div className="wa-error" role="alert">Choose a different name.</div>}
          <button className="btn wa-submit" disabled={!valid}>Add demo signer</button>
        </> : (
          <div className="new-key-options">
            {choices.map(({ name, Icon, detail }) => {
              const unavailable = name === 'Session key' && !connect
              return (
                <button key={name} type="button" aria-label={name} disabled={unavailable}
                  onClick={() => name === 'Session key' ? connect?.() : setType(name)}>
                  <Icon size={19} />
                  <span>{name}<small>{unavailable ? 'All available apps are connected.' : detail}</small></span>
                  {!unavailable && <ChevronRight size={15} />}
                </button>
              )
            })}
          </div>
        )}
      </form>
    </dialog>
  )
}

export default function NewKey({ demo, onOpen }: { demo: Demo; onOpen: () => void }) {
  const [picker, setPicker] = useState(false)
  const [params, setParams] = useSearchParams()
  const connecting = params.has('connect')
  const passkey = params.get('connect') === 'passkey'
  const available = agents.filter(agent => !demo.access.active.has(agent.name))

  function setConnecting(open: boolean) {
    setPicker(false)
    if (open === connecting && !passkey) return
    const next = new URLSearchParams(params)
    if (open) next.set('connect', '1')
    else next.delete('connect')
    setParams(next, { replace: true })
  }

  return <>
    <button className="new-key" aria-haspopup="dialog" onClick={() => { onOpen(); setPicker(true) }}>
      <Plus size={14} />New key
    </button>
    {connecting && !passkey && available.length > 0
      ? <ConnectApp available={available} cancel={() => setConnecting(false)} />
      : (picker || connecting) && <KeyPicker demo={demo} initialType={passkey ? 'Passkey' : undefined} close={() => setConnecting(false)}
          connect={available.length ? () => setConnecting(true) : undefined} />}
  </>
}
