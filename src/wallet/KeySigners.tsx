import { useState } from 'react'
import { Fingerprint, Plus, Usb, UserRound, Minus } from 'lucide-react'
import AccountMark, { type Demo } from './AccountMark'
import { builtInSigners, type AgentAccess, type Signer } from './useAgentAccess'

function AddSigner({ access, close }: { access: AgentAccess; close: () => void }) {
  const [name, setName] = useState('')
  const [type, setType] = useState<Signer['type']>('Passkey')
  const duplicate = [...access.signers.keys()].some(existing => existing.toLowerCase() === name.trim().toLowerCase())
  return (
    <form className="access-row key-signer-form" onSubmit={event => {
      event.preventDefault()
      if (!name.trim() || duplicate) return
      access.changeSigner({ name: name.trim(), type }, 'Added')
      close()
    }}>
      <div role="group" aria-label="Signer type">
        {(['Passkey', 'Hardware wallet'] as const).map(option =>
          <button type="button" key={option} aria-pressed={type === option} onClick={() => setType(option)}>{option}</button>)}
      </div>
      <label>
        Signer name
        <input autoFocus required maxLength={32} value={name} onChange={e => setName(e.target.value)}
          placeholder={type === 'Passkey' ? 'iPhone' : 'Backup Ledger'} />
        {duplicate && <small>Choose a different name.</small>}
      </label>
      <div className="access-actions">
        <button type="button" onClick={close}>Cancel</button>
        <button className="access-save" disabled={duplicate || !name.trim()}>Add demo signer</button>
      </div>
    </form>
  )
}

function Personal({ access }: { access: AgentAccess }) {
  const [adding, setAdding] = useState(false)
  return (
    <section className="portfolio-panel key-signers" aria-label="Personal signers">
      <header>
        <AccountMark id="personal" />
        <h2>Personal<small>Any one signer can approve</small></h2>
        {!adding && <button onClick={() => setAdding(true)}><Plus size={14} />Add signer</button>}
      </header>
      {[...access.signers.values()].map(signer => {
        const Icon = signer.type === 'Passkey' ? Fingerprint : Usb
        return (
          <div className="key-signer" key={signer.name}>
            <Icon size={16} />
            <span>{signer.name}</span>
            <small>{signer.type}</small>
            {!builtInSigners.some(item => item.name === signer.name) &&
              <button className="access-icon" aria-label={'Remove ' + signer.name} data-tooltip="Remove demo signer"
                onClick={() => access.changeSigner(signer, 'Removed')}><Minus /></button>}
          </div>
        )
      })}
      {adding && <AddSigner access={access} close={() => setAdding(false)} />}
    </section>
  )
}

export default function KeySigners({ demo }: { demo: Demo }) {
  const { scope, access } = demo
  return (
    <section className="key-section" aria-labelledby="key-signers-heading">
      <h2 id="key-signers-heading">Signers</h2>
      <div className="key-accounts">
        {(scope === 'all' || scope === 'personal') && <Personal access={access} />}
        {(scope === 'all' || scope === 'treasury') && (
          <section className="portfolio-panel key-signers" aria-label="Treasury signers">
            <header>
              <AccountMark id="treasury" />
              <h2>Treasury Safe<small>2 of 3 signatures required</small></h2>
            </header>
            {['You', 'Alice', 'Bob'].map(name => (
              <div className="key-signer" key={name}>
                <UserRound size={16} /><span>{name}</span><small>Owner</small>
              </div>
            ))}
          </section>
        )}
        {(scope === 'fees' || scope === 'meridian') && (
          <section className="portfolio-panel key-signers">
            <header>
              <AccountMark id={scope} />
              <h2>{scope === 'fees' ? 'Fee account' : 'Meridian Predict'}
                <small>Managed by Personal. Switch to Personal to manage signers.</small>
              </h2>
            </header>
          </section>
        )}
      </div>
    </section>
  )
}
