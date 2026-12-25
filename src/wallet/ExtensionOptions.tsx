import { useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import type { Demo } from './AccountMark'
import { targetAccount, type Target } from './implementations'
import SafeExtensionOptions, { safeDefaults } from './SafeExtensionOptions'
import { agents, durationDays } from './useAgentAccess'
import { EditPolicy } from './KeySigners'

const expiry = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })

export const extensionDefaults: Record<string, Record<string, string>> = {
  ...safeDefaults,
  'Session keys': { access: 'limited' },
  'Passkeys': { verification: 'required' },
  'Social recovery': { delay: '14' },
}

type Props = {
  item: string
  demo: Demo
  target: Target
  values: Record<string, string>
  change: (field: string, value: string) => void
  ready: boolean
}

export default function ExtensionOptions({ item, demo, target, values, change, ready }: Props) {
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState(false)
  function openKey(kind: string) {
    const next = new URLSearchParams(params)
    next.set('connect', kind)
    setParams(next, { replace: true })
  }
  const personal = targetAccount(target) === 'personal'
  if (item === 'Social recovery') {
    return <>
      <div className="extension-fields">
        <div className="extension-wide">
          <div className="extension-guardians">
            <strong>2 of 3 guardians</strong>
            <button type="button" aria-haspopup="dialog" aria-label="Edit recovery guardians" onClick={() => setEditing(true)}>
              <Pencil size={12} />Edit
            </button>
          </div>
          <p>{demo.guardians.join(' · ')}</p>
        </div>
        <label className="extension-wide">Recovery delay
          <select value={values.delay} onChange={e => change('delay', e.target.value)}>
            {[1, 3, 7, 14, 30].map(days =>
              <option key={days} value={days}>{days} {days === 1 ? 'day' : 'days'}</option>)}
          </select>
        </label>
      </div>
      {editing && <EditPolicy demo={demo} mode="guardians" close={() => setEditing(false)} />}
    </>
  }
  if (item === 'Passkeys') {
    const signers = [...demo.access.signers.values()].filter(signer => signer.type === 'Passkey')
    return <div className="extension-fields">
      <label className="extension-wide">Device verification
        <select value={values.verification} onChange={e => change('verification', e.target.value)}>
          <option value="required">Require biometrics or PIN</option>
          <option value="preferred">Verify when available</option>
        </select>
      </label>
      {personal && <div className="extension-wide extension-key-list">
        {signers.map(signer => <span key={signer.name}>{signer.name}<small>Passkey</small></span>)}
        <button type="button" aria-haspopup="dialog" onClick={() => openKey('passkey')}><Plus size={14} />Add passkey</button>
      </div>}
    </div>
  }
  if (item === 'Session keys') {
    const sessions = [...demo.access.active].filter(([, key]) => key.mode === 'session')
    const available = agents.some(agent => !demo.access.active.has(agent.name))
    return <div className="extension-fields">
      <label className="extension-wide">App permissions
        <select value={values.access} onChange={e => change('access', e.target.value)}>
          <option value="limited">Use each key’s limit</option>
          <option value="propose">Propose only</option>
        </select>
      </label>
      {target === 'personal' && <div className="extension-wide extension-key-list">
        {sessions.map(([name, key]) => <span key={name}>{name}
          <small>
            {values.access === 'propose' ? 'Propose only' : key.limit + ' USDC/day'}
            {' · Expires '}{expiry.format(key.time + durationDays * 86_400_000)}
          </small>
        </span>)}
        {available && (ready
          ? <button type="button" aria-haspopup="dialog" onClick={() => openKey('1')}><Plus size={14} />New session key</button>
          : <p>Save these settings before connecting a new app.</p>)}
      </div>}
    </div>
  }
  return <SafeExtensionOptions item={item} values={values} change={change} />
}
