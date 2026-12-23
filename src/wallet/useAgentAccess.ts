import { useState } from 'react'

export const agents = [
  { name: 'Claude', command: 'claude' },
  { name: 'Amp', command: 'amp -x' },
  { name: 'Codex', command: 'codex' },
  { name: 'OpenCode', command: 'opencode run' },
  { name: 'Cursor', command: 'agent' },
]

const storageKey = 'ethereum.demo-access.v1'
export const defaultLimit = 25
export const demoCode = 'DEMO-ETH1'
export const durationDays = 30
type Change = { name: string; action: 'Connected' | 'Limit changed' | 'Revoked'; limit: number; time: number }
type Save = (name: string, action: Change['action'], limit: number) => void

function readChanges(): Change[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || '[]')
    // Earlier previews stored one numeric limit without a connection.
    if (Array.isArray(saved)) return saved.filter(event =>
      agents.some(agent => agent.name === event?.name) &&
      ['Connected', 'Limit changed', 'Revoked'].includes(event.action) &&
      Number.isFinite(event.limit) && event.limit > 0 && Number.isFinite(event.time))
  } catch {
    // Keep the demo usable when storage is unavailable.
  }
  return []
}

export function useAgentAccess() {
  const [changes, setChanges] = useState(readChanges)

  const save: Save = (name, action, limit) => {
    const next = [...changes, { name, action, limit, time: Date.now() }]
    setChanges(next)
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // Changes still apply in memory.
    }
  }

  const active = new Map<string, number>()
  const cutoff = Date.now() - durationDays * 86_400_000
  for (const { name, action, limit, time } of changes) {
    if (action === 'Revoked') active.delete(name)
    else if (action === 'Connected' ? time > cutoff : active.has(name)) active.set(name, limit)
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
