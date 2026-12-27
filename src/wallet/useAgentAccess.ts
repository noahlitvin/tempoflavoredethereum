import { useEffect, useState } from 'react'

export const agents = [
  { name: 'Claude', command: 'claude' },
  { name: 'Amp', command: 'amp -x' },
  { name: 'Codex', command: 'codex' },
  { name: 'OpenCode', command: 'opencode run' },
  { name: 'Grok', command: '' },
]

export const sampleApp = 'Ethereum CLI'

// Display-only identifiers shared by Security and Activity.
export function appKey(name: string, time: number) {
  const index = agents.findIndex(agent => agent.name === name) + 1
  return '0xdea' + index + time.toString(16).padStart(36, '0')
}

const storageKey = 'ethereum.demo-access.v1'
const signerStorageKey = 'ethereum.demo-signers.v1'
export const defaultLimit = 25
export const demoCode = 'DEMO-ETH1'
export const durationDays = 30
export function validDailyLimit(amount: string) {
  return /^\d*\.?\d{0,6}$/.test(amount) && Number(amount) > 0 && Number(amount) * 1e6 <= Number.MAX_SAFE_INTEGER
}

export type KeyMode = 'propose' | 'session'
export type SessionRoute = 'sponsor' | 'usdc'
export type Connection = { limit: number; time: number; mode: KeyMode; feeRoute?: SessionRoute }
type Change = Connection & { name: string; action: 'Connected' | 'Limit changed' | 'Revoked' }
type Save = (name: string, action: Change['action'], limit: number, mode?: KeyMode, feeRoute?: SessionRoute) => void
export type Signer = { name: string; type: 'Passkey' | 'Hardware wallet' }
type SignerChange = Signer & { action: 'Added' | 'Removed'; time: number }
export const ownerSigner: Signer = { name: 'MacBook', type: 'Passkey' }
export const builtInSigners: Signer[] = [
  ownerSigner,
  { name: 'Ledger', type: 'Hardware wallet' },
]

function readSigners(): SignerChange[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(signerStorageKey) || 'null')
    if (Array.isArray(saved)) return saved.filter(event =>
      typeof event?.name === 'string' && ['Passkey', 'Hardware wallet'].includes(event.type) &&
      ['Added', 'Removed'].includes(event.action) && Number.isFinite(event.time))
  } catch {
    // Custom signers are local to this demo session.
  }
  return []
}

function readChanges(): Change[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null')
    // Earlier previews stored one numeric limit without a connection.
    if (Array.isArray(saved)) return saved.filter(event =>
      (event?.name === sampleApp || event?.name === 'Cursor' || agents.some(agent => agent.name === event?.name)) &&
      ['Connected', 'Limit changed', 'Revoked'].includes(event.action) &&
      (event.mode === 'propose' ? event.limit === 0 : Number.isFinite(event.limit) && event.limit > 0) &&
      Number.isFinite(event.time)).map(event => ({ ...event, mode: event.mode ?? 'session' }))
  } catch {
    // Keep the demo usable when storage is unavailable.
  }
  return [{ name: sampleApp, action: 'Connected', mode: 'session', limit: 100, time: Date.now() - 5 * 60_000 }]
}

export function useAgentAccess() {
  const [changes, setChanges] = useState(readChanges)
  const [signerChanges, setSignerChanges] = useState(readSigners)

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(changes))
      sessionStorage.setItem(signerStorageKey, JSON.stringify(signerChanges))
    } catch {
      // Changes still apply in memory.
    }
  }, [changes, signerChanges])

  const signers = new Map(builtInSigners.map(signer => [signer.name, signer]))
  for (const event of signerChanges) {
    if (event.action === 'Removed') signers.delete(event.name)
    else signers.set(event.name, event)
  }
  function changeSigner(signer: Signer, action: SignerChange['action']) {
    setSignerChanges([...signerChanges, { ...signer, action, time: Date.now() }])
  }
  const active = new Map<string, Connection>()
  const cutoff = Date.now() - durationDays * 86_400_000
  for (const { name, action, limit, time, mode, feeRoute } of changes) {
    if (action === 'Revoked') active.delete(name)
    else if (action === 'Connected' && time > cutoff) active.set(name, { limit, time, mode, feeRoute: feeRoute ?? 'sponsor' })
    else if (action === 'Limit changed') {
      const connection = active.get(name)
      if (connection) connection.limit = limit
    }
  }

  const save: Save = (name, action, limit, mode = active.get(name)?.mode ?? 'propose', feeRoute) => {
    setChanges([...changes, { name, action, limit: mode === 'propose' ? 0 : limit, time: Date.now(), mode, feeRoute }])
  }

  function reset() {
    setChanges([])
    setSignerChanges([])
    try {
      sessionStorage.removeItem(storageKey)
      sessionStorage.removeItem(signerStorageKey)
    } catch {
      // Storage is optional for the demo.
    }
  }

  return { changes, active, save, reset, signers, signerChanges, changeSigner }
}

export type AgentAccess = ReturnType<typeof useAgentAccess>
