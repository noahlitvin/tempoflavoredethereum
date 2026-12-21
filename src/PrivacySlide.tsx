import { preload } from 'react-dom'
import DemoRoute from './DemoRoute'
import VenueHelp from './VenueHelp'
import './privacy-slide.css'

const marks = [
  { src: '/brand/tornado-cash.svg', size: 16 },
  { src: '/brand/privacy-pools.svg', size: 18 },
]

export function preloadPrivacy() {
  for (const { src } of marks) preload(src, { as: 'image' })
}

function Accounts({ names }: { names: string[] }) {
  return (
    <div className="privacy-accounts">
      {names.map((name) => (
        <span key={name}>{name}’s account</span>
      ))}
    </div>
  )
}

// The two sets of paths stop at the pool. No pulse tracks an individual payment through it.
function Paths({ outgoing = false }: { outgoing?: boolean }) {
  const delays = outgoing ? [3.3, 4.7, 1.65] : [0, 2.2, 3.85]
  return (
    <svg className="privacy-paths" viewBox="0 0 380 56" fill="none" aria-hidden="true">
      {[63, 190, 317].map((endpoint, i) => {
        const pool = 190 + (i - 1) * 20
        const [a, b] = outgoing ? [pool, endpoint] : [endpoint, pool]
        return (
          <DemoRoute key={endpoint} d={`M${a} 0 C${a} 30 ${b} 26 ${b} 56`} delay={delays[i]} duration={1.15} />
        )
      })}
    </svg>
  )
}

export default function PrivacySlide() {
  return (
    <div className="demo-summary demo-privacy demo-panel">
      <h2>Be incognito on Ethereum</h2>
      <p>Keep your financial activity private while using a public blockchain.</p>
      <Accounts names={['Alice', 'Bob', 'Carol']} />
      <Paths />
      <div className="privacy-pool">
        <VenueHelp
          label="How Tornado Cash and Privacy Pools work"
          description="Tornado Cash obscures the link between deposits and withdrawals. Privacy Pools also screens deposits."
        >
          {marks.map(({ src, size }) => (
            <img key={src} src={src} alt="" width={size} height={size} />
          ))}
        </VenueHelp>
      </div>
      <Paths outgoing />
      <Accounts names={['Dan', 'Eve', 'Faye']} />
      <div className="demo-values">
        <div>
          <strong>1 ETH</strong>
          Deposited
        </div>
        <div>
          <strong>1 ETH</strong>
          Withdrawn
        </div>
      </div>
      <a
        className="privacy-advisory"
        href="https://blog.ethereum.org/2026/12/06/bn254-security-warning"
        target="_blank"
        rel="noreferrer"
      >
        Security advisory
      </a>
    </div>
  )
}
