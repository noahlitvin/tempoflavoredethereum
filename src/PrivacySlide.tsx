import { preload } from 'react-dom'
import DemoRoute from './DemoRoute'
import { protocolDescriptions } from './protocol-descriptions'
import VenueHelp from './VenueHelp'
import './privacy-slide.css'

const marks = [
  { src: '/brand/tornado-cash.svg', size: 16 },
  { src: '/brand/privacy-pools.svg', size: 18 },
]

export function preloadPrivacy() {
  for (const { src } of marks) preload(src, { as: 'image' })
}

function Accounts({ labels }: { labels: string[] }) {
  return (
    <div className="privacy-accounts">
      {labels.map((label) => (
        <div key={label}>
          <span>{label}</span>
        </div>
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
      <Accounts labels={['Alice’s account', 'Bob’s account', 'Carol’s account']} />
      <Paths />
      <VenueHelp
        label="How Tornado Cash and Privacy Pools work"
        description={protocolDescriptions['Tornado Cash'] + ' ' + protocolDescriptions['Privacy Pools']}
      >
        {marks.map(({ src, size }) => (
          <img key={src} src={src} alt="" width={size} height={size} />
        ))}
      </VenueHelp>
      <Paths outgoing />
      <Accounts labels={['Daniel’s account', 'Alice’s new account', 'Bob’s other account']} />
    </div>
  )
}
