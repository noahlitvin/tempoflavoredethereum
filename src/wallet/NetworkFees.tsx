import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import AccountFees from './AccountFees'
import type { Demo } from './AccountMark'
import { accountName, tokens, units, usd, type PaidFee } from './wallet-data'
import Sponsorships from './Sponsorships'
import TokenIcon from './TokenIcon'
import { Selector } from './WalletChart'
import './wallet-settings.css'

const feeTime = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
type Payment = PaidFee & { network: string; time: number; coveredFor?: string }

function PaymentRow({ payment }: { payment: Payment }) {
  const { time, network, amount, symbol, cost, coveredFor, provider, networkCost } = payment
  const name = coveredFor ?? accountName
  const route = coveredFor ? 'Sponsor contract' : provider ?? (symbol === 'ETH' ? 'Direct' : 'Paymaster')
  const charge = units(amount) + ' ' + symbol
  return (
    <details className="payment-row">
      <summary>
        <TokenIcon icon={tokens[symbol === 'ETH' ? 0 : 1].icon} size={26} network={network === 'Base' ? 'Base' : undefined} />
        <span>{name}<small>{network === 'Ethereum Mainnet' ? 'Ethereum' : network}</small></span>
        <span className="payment-method">{route}</span>
        <time dateTime={new Date(time).toISOString()}>{feeTime.format(time)}</time>
        <span className="payment-cost">{usd(cost)}<small>{charge}</small></span>
        <ChevronDown size={15} />
      </summary>
      <dl>
        <div><dt>Network payer</dt><dd>{payment.networkPayer ?? (route === 'Direct' ? name : route)}</dd></div>
        {networkCost != null && <div><dt>Network cost</dt><dd>{usd(networkCost)}</dd></div>}
        {payment.markup != null && payment.markup > 0 && <div><dt>Provider markup</dt><dd>{payment.markup}%</dd></div>}
        <div><dt>{coveredFor ? 'Paid for ' + name : 'You paid'}</dt><dd>{charge}</dd></div>
      </dl>
    </details>
  )
}

function FeeHistory({ demo }: { demo: Demo }) {
  const [filter, select] = useState<'All' | 'Personal' | 'Covered'>('All')
  const { payments } = demo.personalFees()
  const now = new Date()
  const month = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  const covered: Payment[] = demo.sponsoredFees.filter(fee => fee.time >= month).map(fee => ({
    coveredFor: fee.name, time: fee.time, network: 'Ethereum Mainnet',
    payer: 'personal', cost: fee.cost, symbol: 'ETH', amount: fee.eth,
  }))
  const rows = [...(filter === 'Covered' ? [] : payments), ...(filter === 'Personal' ? [] : covered)]
    .sort((a, b) => b.time - a.time)
  const total = rows.reduce((sum, fee) => sum + fee.cost, 0)
  return (
    <section className="portfolio-panel fee-history" aria-label="Fee history">
      <header>
        <h2>History</h2>
        <Selector name="Fee history filter" options={['All', 'Personal', 'Covered']} value={filter} select={select} />
      </header>
      <div>
        <div className="payment-total"><span>Paid this month</span><strong>{usd(total)}</strong></div>
        {rows.map((row, i) => <PaymentRow key={row.time + '-' + i + '-' + filter} payment={row} />)}
        {!rows.length && <p>No fees paid this month.</p>}
      </div>
    </section>
  )
}

export default function NetworkFees({ demo }: { demo: Demo }) {
  if (demo.simulation) return <p className="simulation-note">Choose how to pay network fees when you review a transaction.</p>
  const primary = demo.accounts.find(a => a.id === 'personal')!
  return (
    <div className="wallet-network-fees">
      <AccountFees demo={demo} account={primary} />
      <Sponsorships demo={demo} />
      <FeeHistory demo={demo} />
    </div>
  )
}
