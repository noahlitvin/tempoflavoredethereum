import type { LucideIcon } from 'lucide-react'
import type { Demo } from './AccountMark'

export default function ChangeLog({ changes, name, empty, icon: Icon }: {
  changes: Demo['policyChanges']; name: string; empty: string; icon: LucideIcon
}) {
  if (!changes.length) return <p className="portfolio-panel access-empty">{empty}</p>
  return (
    <ol className="portfolio-panel access-card" aria-label={name}>
      {changes.map((change, index) => (
        <li className="access-row" key={index}>
          <Icon size={19} />
          <div>
            <strong>{change.name}</strong>
            <small>{change.detail}</small>
          </div>
          <time className="access-status" dateTime={new Date(change.time).toISOString()}>
            {new Date(change.time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
          </time>
        </li>
      ))}
    </ol>
  )
}
