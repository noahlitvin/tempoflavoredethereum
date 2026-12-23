import { ChevronRight } from 'lucide-react'
import { Copy } from '../shared'
import { usd } from './wallet-data'
import './subaccounts.css'

const predict = {
  address: '0x5c7e4a900bbf2f0d88679114db118af3cf456ad4',
  available: 85,
  positions: 40,
}

export default function Subaccounts({ hidden }: { hidden: boolean }) {
  const money = (amount: number) => hidden ? '••••••' : usd(amount)
  return (
    <section className="portfolio-panel wallet-subaccounts">
      <h2>Subaccounts</h2>
      <details>
        <summary>
          <img src="/brand/meridian.svg" width="30" height="30" alt="" />
          <span>Meridian Predict<small>Smart account on Robinhood Chain</small></span>
          <span>{money(predict.available + predict.positions)}</span>
          <ChevronRight size={16} />
        </summary>
        <dl>
          <div>
            <dt>Account address</dt>
            <dd><code>{predict.address.slice(0, 6)}…{predict.address.slice(-4)}</code><Copy value={predict.address} /></dd>
          </div>
          <div><dt>Available</dt><dd>{money(predict.available)}</dd></div>
          <div><dt>Open positions</dt><dd>{money(predict.positions)}</dd></div>
        </dl>
      </details>
    </section>
  )
}
