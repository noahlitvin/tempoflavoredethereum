import { useState } from 'react'
import { preload } from 'react-dom'
import { Ghost } from './ExplorerTable'
import { catalog } from './catalog'
import { TokenLogo, tokenLogoUrl } from './shared'
import type { Quote, Rates } from './snapshots'
import VenueHelp from './VenueHelp'
import './lending-slide.css'

type Price = Pick<Quote, 'address' | 'price'>
const collateral = catalog.find((t) => t.symbol === 'wstETH')!
const borrowed = catalog.find((t) => t.symbol === 'USDC')!
const wrappedEth = catalog.find((t) => t.symbol === 'WETH')!

const venues = [
  { src: '/brand/aave.svg', size: 20 },
  { src: '/brand/morpho.svg', size: 16 },
]

export function preloadLending() {
  for (const { src } of venues) preload(src, { as: 'image' })
  for (const token of [collateral, borrowed]) {
    preload(tokenLogoUrl(token), { as: 'image', referrerPolicy: 'no-referrer' })
  }
}

function LendDiagram({ rates }: { rates: Rates | null | undefined }) {
  const loading = rates === undefined
  const apy = rates?.apy == null || rates.morphoApy == null ? null : (rates.apy + rates.morphoApy) / 2
  const supplied = 1000
  const interest = apy == null ? null : (supplied * apy) / 100
  function barHeight(month: number) {
    if (apy == null) return loading ? (92 * month) / 12 : 0
    if (apy === 0) return 0
    return (92 * Math.expm1((Math.log1p(apy / 100) * month) / 12)) / (apy / 100)
  }
  return (
    <div className="lend-diagram demo-panel" aria-busy={loading}>
      <svg viewBox="0 0 380 104" aria-hidden="true">
        <path d="M0 6H380 M0 52H380 M0 98H380" stroke="var(--border)" strokeDasharray="2 4" />
        {Array.from({ length: 12 }, (_, i) => (
          <rect
            key={i}
            x={30 * (i + 1) - 7}
            y={98 - barHeight(i + 1)}
            width={14}
            height={barHeight(i + 1)}
            rx={3}
            fill={apy == null ? 'var(--border)' : 'var(--primary)'}
            opacity={(i + 1) / 15 + 0.2}
          />
        ))}
      </svg>
      <div className="lend-axis">
        <span>Today</span>
        <span>6 months</span>
        <span>1 year</span>
      </div>
      <div className="lend-values">
        <div>
          <strong>{supplied.toLocaleString('en-US')} USDC</strong>
          Supplied
        </div>
        <VenueHelp
          label="How lending interest is estimated"
          description="The estimate averages USDC supply rates from Aave’s V3 Core pool and the Gauntlet USDC Prime vault on Morpho."
        >
          {venues.map(({ src, size }) => (
            <img key={src} src={src} width={size} height={size} alt="" />
          ))}
        </VenueHelp>
        <div aria-live="polite">
          <strong>
            {loading ? <Ghost width={95} /> : interest == null ? '—' : '+' + interest.toFixed(2) + ' USDC'}
          </strong>
          Est. yearly interest
        </div>
      </div>
    </div>
  )
}

type Props = { playing: boolean; quotes?: Price[] }

const loopPath = 'M89 15H164 M216 15H291 M317 90V101Q317 111 307 111H73Q63 111 63 101V90'

function LoopDiagram({ playing, quotes }: Props) {
  const price = (address: string) => quotes?.find((row) => row.address === address)?.price
  // Borrow enough to buy one more wstETH at spot, ignoring fees and slippage.
  const addedValue = price(collateral.address)
  function amount(unitPrice?: number | null, digits = 2) {
    if (!addedValue || !unitPrice) return '—'
    return (addedValue / unitPrice).toLocaleString('en-US', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })
  }
  return (
    <div className="loop-preview demo-panel">
      <div className="loop-diagram">
        <div>
          <TokenLogo token={collateral} />
          <span>Supply wstETH</span>
          <strong>2.00</strong>
        </div>
        <div>
          <TokenLogo token={borrowed} />
          <span>Borrow USDC</span>
          <strong>{amount(price(borrowed.address))}</strong>
        </div>
        <div>
          <img src="/brand/eth.svg" alt="" />
          <span>Swap for ETH</span>
          <strong>{amount(price(wrappedEth.address), 3)}</strong>
        </div>
        <svg viewBox="0 0 380 132" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round">
          <path d={loopPath} strokeDasharray="2 4" />
          <path d="M159 10L164 15L159 20 M286 10L291 15L286 20" />
          <path d="M58 95L63 90L68 95" />
          {playing && (
            <circle r="2.5" fill="var(--primary)" stroke="none">
              <animateMotion
                dur="4s"
                repeatCount="indefinite"
                path={loopPath}
              />
            </circle>
          )}
        </svg>
        <span className="loop-return">
          Stake &amp; resupply <b>+1.00 wstETH</b>
        </span>
      </div>
    </div>
  )
}

export default function LendingSlide(props: Props & { rates: Rates | null | undefined }) {
  const [looping, setLooping] = useState(false)
  return (
    <div className="demo-summary demo-lending">
      <h2>Lend and borrow on Ethereum</h2>
      <p>Lend tokens to earn passive yield, or borrow them for advanced strategies with swaps.</p>
      <div className="demo-groups">
        <button aria-pressed={!looping} onClick={() => setLooping(false)}>
          Lend
        </button>
        <button aria-pressed={looping} onClick={() => setLooping(true)}>
          Loop
        </button>
      </div>
      {looping ? <LoopDiagram {...props} /> : <LendDiagram rates={props.rates} />}
    </div>
  )
}
