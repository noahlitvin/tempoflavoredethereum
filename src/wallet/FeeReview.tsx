import { chooseFee, feeNames, networkName, owner } from './accounts'
import { policyTarget } from './address-policies'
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
  sponsor: 'The sponsor pays publicly and may see your request.',
  covered: 'The fee payment can link the covering account to this transfer.',
  usdc: 'The paymaster can see which account reimburses it.',
  eth: 'The sender pays directly. The transfer remains public.',
}

export default function FeeReview({ demo, tx, source, change }: Props) {
  const options = demo.feesFor(tx)
  const fee = chooseFee(options, source)
  const automatic = chooseFee(options, 'automatic')
  const privateAccount = demo.isPrivate(policyTarget(tx))
  const available: FeeSource[] = ['automatic', ...options.map(o => o.source)]
  const label = (key: FeeSource) => key === 'automatic' && automatic
    ? 'Auto · ' + feeNames[automatic.source] : feeNames[key]
  const amount = fee && units(fee.amount) + ' ' + fee.symbol
  return (
    <div className="fee-review">
      <div><span>Network fee</span>
        <span className="fee-value" aria-live="polite">
          {!fee ? 'Unavailable' : fee.source === 'sponsor' ? 'Sponsored' : usd(fee.cost)}
          {(fee?.source === 'eth' || fee?.source === 'usdc') && ' · ' + amount}
        </span>
      </div>
      <div><span>Pay with</span>
        {change ? (
          <select aria-label="Pay with" value={source} onChange={e => change(e.target.value as FeeSource)}>
            {!available.includes(source) && <option value={source} disabled>{label(source)} unavailable</option>}
            {available.map(key => <option key={key} value={key}>{label(key)}</option>)}
          </select>
        ) : <span className="fee-value">{label(source)}</span>}
      </div>
      {!fee && <small role="alert">
        {source === 'covered' ? 'Check the sponsorship status, monthly limit and ETH balance of ' + feeNames.covered + '.'
          : source === 'sponsor' ? 'App sponsorship is unavailable. Check your network fee preferences.'
          : (change && options.length ? 'Choose another payment method or add' : 'Add') + ' funds on ' + networkName(tx) + '.'}
      </small>}
      {fee?.source === 'covered' && (
        <div><span>Covered by {feeNames.covered}</span><span className="fee-value">{amount}</span></div>
      )}
      {fee?.source === 'usdc' && <>
        <div><span>Paymaster</span><span className="fee-value">Circle (demo)</span></div>
        <small>Circle pays the network in ETH and charges your account in USDC on {networkName(tx)}.</small>
      </>}
      {!demo.simulation && demo.ownerOnly(tx) && (
        <div><span>Approval</span><span className="fee-value">Owner signature</span></div>
      )}
      {privateAccount && fee && (
        <div className="fee-visibility" aria-live="polite">
          <div>Private approval <Draft topic="approval" /></div>
          <small>{demo.needsTwo(tx) ? 'Two signers required.' : 'One signer required.'} A proof would hide signer details. Transfers can still be public.</small>
          <div>Payer visibility <Draft topic="fees" /></div>
          <small>{visibility[fee.source]}</small>
        </div>
      )}
      {owner(tx) === 'treasury' && change && <small>Two owners must approve before execution.</small>}
    </div>
  )
}
