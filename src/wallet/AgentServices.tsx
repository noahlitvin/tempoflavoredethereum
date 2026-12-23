import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Copy } from '../shared'
import './agent-services.css'

const services = [
  { label: 'Payments', prompt: 'Prepare a 25 USDC payment to alice.eth on Base for my approval.' },
  { label: 'Swaps', prompt: 'Compare quotes for swapping 100 USDC to ETH, including network fees.' },
  { label: 'Research', prompt: 'Summarize my Ethereum activity over the last seven days.' },
  { label: 'Domains', prompt: 'Check when my ENS names expire and estimate renewal costs.' },
  { label: 'Art', prompt: 'Make a gallery of the digital art in my Ethereum account.' },
]

export default function AgentServices() {
  const [selected, select] = useState(services[0])
  const [expanded, expand] = useState(false)

  return (
    <section className="portfolio-panel agent-services" aria-labelledby="agent-services-title">
      <div className="agent-services-heading">
        <h2 id="agent-services-title">Give your agent new capabilities</h2>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="agent-examples"
          onClick={() => expand(!expanded)}
        >
          {expanded ? 'Show less' : 'View all services'}
        </button>
      </div>
      <div id="agent-examples">
        {!expanded && (
          <div className="agent-categories" role="group" aria-label="Service category">
            {services.map(service => (
              <button
                key={service.label}
                type="button"
                aria-pressed={selected === service}
                onClick={() => select(service)}
              >
                {service.label}
              </button>
            ))}
          </div>
        )}
        <div aria-live="polite">
          {(expanded ? services : [selected]).map(({ label, prompt }) => (
            <div key={label} className="agent-example">
              <ChevronRight size={15} aria-hidden="true" />
              <div>
                {expanded && <small>{label}</small>}
                {prompt}
              </div>
              <Copy value={prompt} />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
