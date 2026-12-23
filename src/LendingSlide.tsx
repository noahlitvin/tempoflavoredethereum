import { useState } from 'react'
import { preload } from 'react-dom'
import { Ghost } from './ExplorerTable'
import { catalog } from './catalog'
import { TokenLogo, tokenLogoUrl } from './shared'
import type { Quote, Rates } from './snapshots'
import DemoRoute from './DemoRoute'
import { protocolDescriptions } from './protocol-descriptions'
import VenueHelp from './VenueHelp'
import './lending-slide.css'

type Price = Pick<Quote, 'address' | 'price'>
const collateral = catalog.find((t) => t.symbol === 'wstETH')!
const usdc = catalog.find((t) => t.symbol === 'USDC')!
const wrappedEth = catalog.find((t) => t.symbol === 'WETH')!

const venues = [
  { src: '/brand/aave.svg', size: 20 },
  { src: '/brand/morpho.svg', size: 16 },
]

export function preloadLending() {
  for (const { src } of venues) preload(src, { as: 'image' })
  for (const token of [collateral, usdc]) {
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
        {[6, 52, 98].map((y, i) => (
          <DemoRoute key={y} d={`M0 ${y}H380`} variant="grid" delay={i * 2} duration={2.6} />
        ))}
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
          label="How Aave and Morpho work"
          description={protocolDescriptions.Aave + ' ' + protocolDescriptions.Morpho}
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

type Props = { quotes?: Price[] }

// Fixed example from Ethereum block 26,680,527. See docs/looper.md for the rate inputs.
const stakingApy = 3.41355
const ethBorrowApy = 1.95639
const loopApy = 2 * stakingApy - ethBorrowApy

const modes = ['Lend', 'Loop', 'Short'] as const
type Mode = (typeof modes)[number]

function BorrowDiagram({ mode, quotes }: Props & { mode: Exclude<Mode, 'Lend'> }) {
  const short = mode === 'Short'
  const token = short ? usdc : collateral
  const price = (address: string) => quotes?.find((row) => row.address === address)?.price
  // The Loop balances include all rounds. Half the staked position is financed.
  const stakedPrice = price(collateral.address)
  const ethPrice = price(wrappedEth.address)
  const debt = stakedPrice && ethPrice ? (stakedPrice / ethPrice).toFixed(3) : '—'
  const values = short
    ? [
        ['2,000', 'Sold for'],
        ['1,800', 'Bought back'],
        [
          '+200 USDC',
          'Gross profit',
          'The example excludes borrowing interest and fees. If ETH rises, buying it back costs more. A large price rise can trigger liquidation.',
        ],
      ]
    : [
        [stakingApy.toFixed(2) + '%', 'Est. Staking'],
        [ethBorrowApy.toFixed(2) + '%', 'Est. Borrowing Cost'],
        [
          loopApy.toFixed(2) + '%',
          '2× loop',
          'Estimated annual returns in ETH before fees, using Dec 21, 2026 rates and fixed relative prices. At 2×, two units earn staking rewards and one incurs interest. Rates can change and liquidation is possible.',
        ],
      ]
  return (
    <div className="strategy-preview demo-panel">
      <div className="strategy-diagram">
        <div>
          <TokenLogo token={token} />
          <span>Supply {token.symbol}</span>
          <strong>{short ? '4,000' : '2.00'}</strong>
        </div>
        <div>
          <img src="/brand/eth.svg" alt="" />
          <span>Borrow ETH</span>
          <strong>{short ? '1.00' : debt}</strong>
        </div>
        <div>
          <TokenLogo token={token} />
          <span>{short ? 'Sell for USDC' : 'Stake & wrap'}</span>
          <strong>{short ? '+2,000' : '+1.00 wstETH'}</strong>
        </div>
        <svg viewBox="0 0 380 132" preserveAspectRatio="none" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round">
          <DemoRoute d="M89 15H164" duration={0.8} />
          <DemoRoute d="M216 15H291" delay={0.95} duration={0.8} />
          <DemoRoute d="M317 90V101Q317 111 307 111H73Q63 111 63 101V90" delay={1.9} duration={2.5} />
          <path d="M159 10L164 15L159 20 M286 10L291 15L286 20 M58 95L63 90L68 95" />
        </svg>
        <span className="strategy-return">
          {short ? <>Buy back &amp; <b>repay ETH</b></> : <>Resupply for <b>2× exposure</b></>}
        </span>
      </div>
      <div className="strategy-values">
        {values.map(([amount, label, tooltip]) => (
          <div key={label}>
            <strong>{amount}</strong>
            {tooltip ? (
              <button className="strategy-help" data-tooltip={tooltip}>
                {label}
              </button>
            ) : (
              <span>{label}</span>
            )}
          </div>
        ))}
      </div>
      <div className="strategy-caption">
        {short
          ? 'Sell borrowed ETH. If the price falls, you can profit by buying back and repaying.'
          : 'Stake more ETH with borrowed ETH. Earn the spread while staking pays more than borrowing costs.'}
      </div>
    </div>
  )
}

export default function LendingSlide({ rates, quotes }: Props & { rates: Rates | null | undefined }) {
  const [mode, setMode] = useState<Mode>('Lend')
  return (
    <div className="demo-summary demo-lending">
      <h2>Lend and borrow on Ethereum</h2>
      <p>Lend tokens to earn passive yield, or borrow them for advanced strategies with swaps.</p>
      <div className="demo-groups">
        {modes.map((name) => (
          <button key={name} aria-pressed={mode === name} onClick={() => setMode(name)}>
            {name}
          </button>
        ))}
      </div>
      {mode === 'Lend' ? <LendDiagram rates={rates} /> : <BorrowDiagram key={mode} mode={mode} quotes={quotes} />}
    </div>
  )
}
