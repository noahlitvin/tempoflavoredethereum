import { privateTotal } from './useDemoWallet'
import { owner } from './accounts'
import { useMemo, useState, type PointerEvent } from 'react'
import { useSlidingHighlight } from '../useSlidingHighlight'
import { tokens, usd, type Entry } from './wallet-data'
import './wallet-chart.css'

const ranges = ['7D', '30D', '6M', 'All'] as const
const metrics = ['Spend', 'Balance'] as const
type Range = typeof ranges[number]
type Metric = typeof metrics[number]
const label = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const price = (symbol: string) => tokens.find(t => t.symbol === symbol)?.price ?? 0
const dollars = (value: number) => usd(value).replace(/\.00$/, '')

// Replay actual demo transfers. Only the market revaluation between daily closes is simulated.
function series(entries: Entry[], total: number, range: Range, all: boolean) {
  const ordered = entries.toSorted((a, b) => a.time - b.time)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = new Date(today)
  if (range === 'All') {
    start.setTime(Math.min(today.getTime() - 86_400_000, ordered[0]?.time ?? Infinity))
    start.setHours(0, 0, 0, 0)
  } else if (range === '6M') start.setMonth(start.getMonth() - 6)
  else start.setDate(start.getDate() - (range === '7D' ? 6 : 29))

  let next = 0, cash = all ? 125 + privateTotal : 0, assets = 0, incoming = 0, outgoing = 0
  function change(symbol: string, amount: number) {
    if (symbol === 'USDC' || symbol === 'USDe') cash += amount
    else assets += amount * price(symbol)
  }
  const points = []
  const date = new Date(start)
  while (date <= today) {
    const time = date.getTime()
    const age = Math.round((today.getTime() - time) / 86_400_000)
    date.setDate(date.getDate() + 1)
    while (next < ordered.length && ordered[next].time < date.getTime()) {
      const tx = ordered[next++]
      if (tx.fee && (all || tx.fee.payer === owner(tx))) {
        change(tx.fee.symbol, -tx.fee.amount)
        if (tx.time >= start.getTime()) outgoing += tx.fee.cost
      }
      change(tx.symbol, tx.kind === 'Receive' ? tx.amount : -tx.amount)
      if (tx.kind === 'Swap') change(tx.toSymbol, tx.toAmount)
      else if (tx.time >= start.getTime()) {
        if (tx.kind === 'Receive') incoming += tx.amount * price(tx.symbol)
        else outgoing += tx.amount * price(tx.symbol)
      }
    }
    const index = 1 - 0.0006 * age - 0.047 * Math.sin(age / 2) - 0.026 * Math.sin(age * 1.8) + 0.064 * Math.sin(age / 11)
    const balance = age ? Math.max(0, cash + assets * index) : total
    const spent: number = outgoing - (points.at(-1)?.Spend ?? 0)
    points.push({ time, Balance: balance, Spend: outgoing, spent })
  }
  return { points, incoming, outgoing }
}

export function Selector<T extends string>({ options, value, select, name }: {
  options: readonly T[]; value: T; select: (value: T) => void; name: string
}) {
  const rail = useSlidingHighlight<HTMLDivElement>(value)
  return (
    <div className="wallet-chart-options sliding-highlight" role="group" aria-label={name} ref={rail}>
      {options.map(option => (
        <button key={option} aria-pressed={value === option} className={value === option ? 'active' : ''}
          onClick={() => select(option)}>{option}</button>
      ))}
    </div>
  )
}

export default function WalletChart({ entries, total, hidden, all }: { all: boolean; entries: Entry[]; total: number; hidden: boolean }) {
  const [metric, setMetric] = useState<Metric>('Spend')
  const [range, setRange] = useState<Range>('30D')
  const [hover, setHover] = useState<number | null>(null)
  const { points, incoming, outgoing } = useMemo(() => series(entries, total, range, all), [entries, total, range, all])
  const values = points.map(p => p[metric])
  const last = points.length - 1
  const current = Math.min(last, hover ?? last)
  const max = Math.max(...values)
  const min = Math.min(...values)
  const step = 10 ** Math.floor(Math.log10(Math.max(1, max - min))) / 2
  const high = max ? Math.ceil(max / step) * step : 1
  const low = Math.max(0, Math.min(high - step, Math.floor(min / step) * step))
  const y = (value: number) => (high - value) * 100 / (high - low)
  const display = (value: number) => hidden ? '••••' : dollars(value)
  const stats = metric === 'Balance'
    ? { 'Money in': incoming, 'Money out': outgoing, Lowest: min }
    : { 'Money out': outgoing, 'Daily average': outgoing / points.length, Highest: Math.max(...points.map(p => p.spent)) }

  function scrub(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    setHover(Math.round(last * Math.max(0, Math.min(1, (event.clientX - box.left) / box.width))))
  }
  return (
    <section className="portfolio-panel wallet-chart">
      <header>
        <h2>{metric}</h2>
        <Selector name="Metric" options={metrics} value={metric} select={setMetric} />
        <Selector name="Time range" options={ranges} value={range} select={setRange} />
      </header>
      <div className="wallet-chart-value">{hidden ? '••••••' : usd(values[current])}</div>
      <div className="wallet-plot">
        <div className="wallet-scale">
          {[high, (high + low) / 2, low].map(n => <span key={n}>{display(n)}</span>)}
        </div>
        <div className="wallet-line" onPointerMove={scrub} onPointerDown={scrub}
          onPointerCancel={() => setHover(null)} onPointerLeave={() => setHover(null)}
          onBlur={() => setHover(null)} tabIndex={0} role="slider" aria-label={metric + ' history'}
          aria-valuemin={0} aria-valuemax={last} aria-valuenow={current}
          aria-valuetext={label.format(points[current].time) + ', ' + display(values[current])}
          onKeyDown={e => {
            switch (e.key) {
              case 'ArrowLeft': case 'ArrowDown': setHover(Math.max(0, current - 1)); break
              case 'ArrowRight': case 'ArrowUp': setHover(Math.min(last, current + 1)); break
              case 'Home': setHover(0); break
              case 'End': setHover(last); break
              case 'Escape': setHover(null); break
              default: return
            }
            e.preventDefault()
          }}
        >
          <svg key={metric + range} aria-hidden="true" viewBox={`0 0 ${last} 100`} preserveAspectRatio="none">
            <polyline points={values.map((v, i) => i + ',' + y(v)).join(' ')} vectorEffect="non-scaling-stroke" />
          </svg>
          {hover !== null && (
            <div className="wallet-chart-rule" style={{ left: current / last * 100 + '%' }}>
              <span>{label.format(points[current].time)}</span>
              <i style={{ top: y(values[current]) + '%' }} />
            </div>
          )}
          <div className="wallet-chart-dates">
            {[0, 1, 2, 3, 4].map(i => <span key={i}>{i === 4 ? 'Today' : label.format(points[Math.round(last * i / 4)].time)}</span>)}
          </div>
        </div>
      </div>
      <div className="wallet-chart-stats">
        {Object.entries(stats).map(([name, value]) => <span key={name}>{name} <b>{display(value)}</b></span>)}
      </div>
    </section>
  )
}
