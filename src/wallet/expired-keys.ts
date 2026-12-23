import type { Demo } from './AccountMark'
import { chatPlan } from './chat-session.ts'
import { durationDays } from './useAgentAccess.ts'

type KeyEvent = { name: string; action: 'Connected' | 'Limit changed' | 'Revoked'; time: number }
type EndedKey = { name: string; detail: string; time: number }

export function expiredKeys(demo: Demo, now = Date.now()): EndedKey[] {
  const ended: EndedKey[] = []

  function collect(events: KeyEvent[], days: number) {
    const expirations = new Map<string, number>()
    for (const { name, action, time } of events) {
      if (action === 'Limit changed' || time > now) continue
      // A grant ends once, at its deadline or at the earlier revoke/reconnect.
      const expires = expirations.get(name)
      if (expires !== undefined) {
        if (expires <= time) ended.push({ name, detail: 'Expired', time: expires })
        else ended.push({ name, detail: action === 'Revoked' ? 'Revoked' : 'Replaced', time })
      }
      if (action === 'Connected') expirations.set(name, time + days * 86_400_000)
      else expirations.delete(name)
    }
    for (const [name, time] of expirations) {
      if (time <= now) ended.push({ name, detail: 'Expired', time })
    }
  }

  collect(demo.access.changes, durationDays)
  // Chat prepends new events, while app and signer histories append them.
  collect(demo.chat.history.toReversed().map(event => ({ ...event, name: 'Terminal Chat' })), chatPlan.days)
  for (const { name, action, time } of demo.access.signerChanges) {
    if (action === 'Removed' && time <= now) ended.push({ name, detail: 'Removed', time })
  }
  return ended.sort((a, b) => b.time - a.time)
}
