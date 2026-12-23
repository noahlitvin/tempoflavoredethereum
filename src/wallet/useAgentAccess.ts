import { useEffect, useState } from 'react'

export const agents = [
  { name: 'Claude', command: 'claude' },
  { name: 'Amp', command: 'amp -x' },
  { name: 'Codex', command: 'codex' },
  { name: 'OpenCode', command: 'opencode run' },
  { name: 'Cursor', command: 'agent' },
]

export const sampleApp = 'Ethereum CLI'

// Display-only identifiers shared by Keys and Activity.
export function appKey(name: string, time: number) {
  const index = agents.findIndex(agent => agent.name === name) + 1
  return '0xdea' + index + time.toString(16).padStart(36, '0')
}

const storageKey = 'ethereum.demo-access.v1'
export const defaultLimit = 25
export const demoCode = 'DEMO-ETH1'
export const durationDays = 30
type Change = { name: string; action: 'Connected' | 'Limit changed' | 'Revoked'; limit: number; time: number }
type Save = (name: string, action: Change['action'], limit: number) => void

function readChanges(): Change[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null')
    // Earlier previews stored one numeric limit without a connection.
    if (Array.isArray(saved)) return saved.filter(event =>
      (event?.name === sampleApp || agents.some(agent => agent.name === event?.name)) &&
      ['Connected', 'Limit changed', 'Revoked'].includes(event.action) &&
      Number.isFinite(event.limit) && event.limit > 0 && Number.isFinite(event.time))
  } catch {
    // Keep the demo usable when storage is unavailable.
  }
  return [{ name: sampleApp, action: 'Connected', limit: 100, time: Date.now() - 5 * 60_000 }]
}

export function useAgentAccess() {
  const [changes, setChanges] = useState(readChanges)

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(changes))
    } catch {
      // Changes still apply in memory.
    }
  }, [changes])

  const save: Save = (name, action, limit) => {
    setChanges([...changes, { name, action, limit, time: Date.now() }])
  }

  const active = new Map<string, { limit: number; time: number }>()
  const cutoff = Date.now() - durationDays * 86_400_000
  for (const { name, action, limit, time } of changes) {
    if (action === 'Revoked') active.delete(name)
    else if (action === 'Connected' && time > cutoff) active.set(name, { limit, time })
    else if (action === 'Limit changed') {
      const connection = active.get(name)
      if (connection) connection.limit = limit
    }
  }

  function reset() {
    setChanges([])
    try {
      sessionStorage.removeItem(storageKey)
    } catch {
      // Storage is optional for the demo.
    }
  }

  return { changes, active, save, reset }
}

export type AgentAccess = ReturnType<typeof useAgentAccess>
