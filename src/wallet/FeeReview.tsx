import { feeNames, networkName, owner } from './accounts'
import { units, usd, type FeeSource, type Transfer } from './wallet-data'
import type { Demo } from './AccountMark'
import './fee-review.css'

type Props = {
  demo: Demo
  tx: Transfer
  source: FeeSource
  change?: (value: FeeSource) => void
}

export default function FeeReview({ demo, tx, source, change }: Props) {
  const fee = demo.payerFor(tx, source)
  const options = demo.feesFor(tx)
  const available = ['automatic', ...options.map(o => o.source)] as FeeSource[]
  const label = (key: FeeSource) => {
    const choice = demo.payerFor(tx, key)
    if (key === 'automatic') return 'Auto' + (choice ? ' · ' + feeNames[choice.source] : '')
    return feeNames[key]
  }
  return (
    <div className="fee-review">
      <div>Network fee <span>{!fee ? 'Unavailable' : fee.cost ? usd(fee.cost) + ' · ' + units(fee.amount) + ' ' + fee.symbol : 'Sponsored'}</span></div>
      <div>Paid by
        {change ? (
          <select aria-label="Paid by" value={source} onChange={e => change(e.target.value as FeeSource)}>
            {!available.includes(source) && <option value={source} disabled>{label(source)} unavailable</option>}
            {available.map(key => <option key={key} value={key}>{label(key)}</option>)}
          </select>
        ) : <span>{label(source)}</span>}
      </div>
      {!fee ? <small role="alert">Choose an available payer or add funds on {networkName(tx)}.</small>
        : fee.symbol === 'USDC' && <small>A paymaster covers gas on {networkName(tx)} and charges USDC.</small>}
      {owner(tx) === 'treasury' && change && <small>Two owners must approve before execution.</small>}
    </div>
  )
}
