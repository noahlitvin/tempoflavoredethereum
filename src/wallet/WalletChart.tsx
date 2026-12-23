import { tokens, usd, type Entry } from './wallet-data'
import './wallet-chart.css'

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'narrow' })
const dateLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const axisLabel = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

function spending(entries: Entry[]) {
  const today = new Date()
  const days = Array.from({ length: 7 }, (_, i) => ({
    date: new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + i),
    value: 0,
  }))
  for (const entry of entries) {
    if (entry.kind !== 'Send' || entry.time > today.getTime()) continue
    const day = days.findLast(d => d.date.getTime() <= entry.time)
    const token = tokens.find(t => t.symbol === entry.symbol)
    if (day && token) day.value += token.price * entry.amount
  }
  return days
}

// Four equal divisions with a little headroom above the largest transfer day.
function tickSize(peak: number) {
  if (!peak) return 1.25
  const raw = Math.max(0.01, peak / 3.5)
  const base = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map(n => n * base).find(n => n >= raw) ?? raw
  return Math.ceil(step * 100) / 100
}

export default function WalletChart({ entries }: { entries: Entry[] }) {
  const days = spending(entries)
  const step = tickSize(Math.max(...days.map(d => d.value)))
  const total = days.reduce((sum, d) => sum + d.value, 0)

  return (
    <section className="portfolio-panel wallet-chart">
      <header>
        <h2>Last 7 Days</h2>
        <div>{usd(total)}<small>Total spent</small></div>
      </header>
      <div className="wallet-spending">
        <div className="wallet-scale" aria-hidden="true">
          {[4, 3, 2, 1, 0].map(i => <span key={i}>${axisLabel.format(i * step)}</span>)}
        </div>
        <div className="wallet-bars">
          {days.map(({ date, value }, i) => {
            const label = dateLabel.format(date)
            const description = label + ' · ' + usd(value)
            return (
              <div key={label} tabIndex={0} role="img" aria-label={description} data-tooltip={description}>
                <i style={{ height: value / (4 * step) * 100 + '%' }} />
                <span>{weekday.format(date)}</span>
                {(i === 0 || i === 6) && <small>{label}</small>}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
