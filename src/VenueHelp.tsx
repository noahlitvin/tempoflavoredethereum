import type { ReactNode } from 'react'
import './venue-help.css'

type Props = { label: string; description: string; children: ReactNode }

export default function VenueHelp({ label, description, children }: Props) {
  return (
    <div className="venue-help">
      <button aria-label={label} data-tooltip={description}>
        {children}
      </button>
    </div>
  )
}
