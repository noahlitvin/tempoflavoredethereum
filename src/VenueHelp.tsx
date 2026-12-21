import type { ReactNode } from 'react'
import './venue-help.css'

type Props = { label: string; description: string; children: ReactNode }

export default function VenueHelp({ label, description, children }: Props) {
  return (
    <div className="venue-help">
      <button className="demo-glow" aria-label={label} data-tooltip={description}>
        {children}
      </button>
    </div>
  )
}
