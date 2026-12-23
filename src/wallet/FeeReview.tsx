import { chooseFee, feeNames, networkName, owner } from './accounts'
import { units, usd, type FeeSource, type Transfer } from './wallet-data'
import type { Demo } from './AccountMark'
import Draft from './Draft'
import './fee-review.css'

type Props = {
  demo: Demo
  tx: Transfer
  source: FeeSource
  change?: (value: FeeSource) => void
}

const visibility = {
  reserve: 'A shared fee payer can link your accounts.',
  sponsor: 'The sponsor pays publicly and may see your request.',
  usdc: 'The paymaster can see which account reimburses it.',
  eth: 'The sender pays directly. The transfer remains public.',
}

export default function FeeReview({ demo, tx, source, change }: Props) {
  const options = demo.feesFor(tx)
  const fee = chooseFee(options, source)
  const privateAccount = demo.isPrivate(owner(tx))
  const needsOverride = !fee && source === 'automatic' && options.some(o => o.manualOnly)
  const available = ['automatic', ...options.map(o => o.source)] as FeeSource[]
  const label = (key: FeeSource) => {
    if (key !== 'automatic') return feeNames[key]
    const choice = chooseFee(options, key)
    return 'Auto' + (choice ? ' · ' + feeNames[choice.source] : '')
  }
  return (
    <div className="fee-review">
      <div>Network fee <span className="fee-value">{!fee ? 'Unavailable' : fee.cost ? usd(fee.cost) + ' · ' + units(fee.amount) + ' ' + fee.symbol : 'Sponsored'}</span></div>
      <div>Paid by
        {change ? (
          <select aria-label="Paid by" value={source} onChange={e => change(e.target.value as FeeSource)}>
            {!available.includes(source) && <option value={source} disabled>{label(source)} unavailable</option>}
            {available.map(key => <option key={key} value={key}>{label(key)}</option>)}
          </select>
        ) : <span className="fee-value">{label(source)}</span>}
      </div>
      {!fee && !needsOverride && <small role="alert">Choose an available payer or add funds on {networkName(tx)}.</small>}
      {fee?.symbol === 'USDC' && <small>A paymaster covers gas on {networkName(tx)} and charges USDC.</small>}
      {privateAccount && (fee || needsOverride) && (
        <div className="fee-visibility" aria-live="polite">
          <div>Private approval <Draft topic="approval" /></div>
          <small>{demo.needsTwo(tx) ? 'Two signers required.' : 'One signer required.'} A proof would hide signer details. Transfers can still be public.</small>
          <div>Payer visibility <Draft topic="fees" /></div>
          <small className={fee?.source === 'reserve' ? 'fee-warning' : undefined}>
            {fee ? visibility[fee.source] : 'Automatic skips the shared fee account. Choose it manually or leave enough for gas.'}
          </small>
        </div>
      )}
      {owner(tx) === 'treasury' && change && <small>Two owners must approve before execution.</small>}
    </div>
  )
}
