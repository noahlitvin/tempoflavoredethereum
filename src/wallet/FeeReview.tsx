import { accountInfo, chooseFee, feeNames, networkName, owner } from './accounts'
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
  const grant = fee?.source === 'covered' && demo.sponsorships.find(g => g.address === accountInfo[owner(tx)].address)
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
      {fee?.source === 'sponsor' && tx.kind !== 'Receive' && (
        <small>{tx.app} covers the network fee in ETH. You owe no USDC.</small>
      )}
      {fee?.source === 'covered' && <>
        <div><span>Covered by {feeNames.covered}</span><span className="fee-value">{amount}</span></div>
        {grant && <small>After this fee, {usd(Math.max(0, grant.limit - grant.spent - fee.cost))} of the {usd(grant.limit)} monthly sponsorship remains.</small>}
      </>}
      {fee?.source === 'usdc' && <>
        <div><span>Paymaster <Draft topic="paymaster" /></span><span className="fee-value">Circle (demo)</span></div>
        <small>Circle pays the network fee in ETH on {networkName(tx)}. You reimburse Circle {amount}.</small>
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
