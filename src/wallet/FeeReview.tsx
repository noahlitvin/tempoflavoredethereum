import { useEffect, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { accountInfo, chooseFee, feeNames, networkName, owner, type FeeOption } from './accounts'
import { policyTarget } from './address-policies'
import { units, usd, type FeeSource, type Transfer } from './wallet-data'
import type { Demo } from './AccountMark'
import Draft from './Draft'
import './fee-review.css'

// Keep a signed quote's original deadline across approvals and page reloads.
export function useFeeQuote(fee?: FeeOption, lockedUntil?: number) {
  const [issued, issue] = useState(Date.now)
  const [expired, expire] = useState(false)
  const expires = lockedUntil ?? (fee?.validFor ? issued + fee.validFor * 1000 : undefined)
  useEffect(() => {
    if (!expires) return
    const timer = window.setTimeout(() => expire(true), Math.max(0, expires - Date.now()))
    return () => clearTimeout(timer)
  }, [expires])
  return {
    expires, expired: !!expires && (expired || Date.now() >= expires),
    refresh: () => { issue(Date.now()); expire(false) },
  }
}

type Props = {
  demo: Demo
  tx: Transfer
  source: FeeSource
  quote: ReturnType<typeof useFeeQuote>
  change?: (value: FeeSource) => void
}

const visibility = {
  sponsor: 'The sponsor pays publicly and may see your request.',
  covered: 'The fee payment can link the covering account to this transfer.',
  usdc: 'The payer can see which account reimburses it.',
  eth: 'The transfer remains public.',
  included: 'The order and settlement can reveal your address.',
}

export default function FeeReview({ demo, tx, source, change, quote }: Props) {
  const options = demo.feesFor(tx)
  const fee = chooseFee(options, source)
  const grant = fee?.source === 'covered' && demo.sponsorships.find(g => g.address === accountInfo[owner(tx)].address)
  const automatic = chooseFee(options, 'automatic')
  const privateAccount = demo.isPrivate(policyTarget(tx))
  const available: FeeSource[] = ['automatic', ...options.map(o => o.source)]
  const label = (key: FeeSource) => key === 'automatic' && automatic
    ? 'Auto · ' + feeNames[automatic.source] : feeNames[key]
  const included = fee?.source === 'included'
  const pays = fee?.payer === owner(tx)
  const frames = demo.implementations[policyTarget(tx)].name === 'Default' && !tx.network
  return (
    <div className="fee-review">
      {included ? <>
        <div>Settlement<span className="fee-value">Included in quote</span></div>
        <small>You sign an offchain order using your existing USDC approval. The solver pays for settlement.</small>
      </> : <>
        <div><span>Pay with</span>
          {change ? (
            <select aria-label="Pay with" value={source} onChange={e => { quote.refresh(); change(e.target.value as FeeSource) }}>
              {!available.includes(source) && <option value={source} disabled>{label(source)} unavailable</option>}
              {available.map(key => <option key={key} value={key}>{label(key)}</option>)}
            </select>
          ) : <span className="fee-value">{label(source)}</span>}
        </div>
        {!fee && <small role="alert">
          {source === 'covered' ? 'Check the sponsor’s limits and available ETH.'
            : source === 'sponsor' ? 'App sponsorship is unavailable. Check your network fee preferences.'
            : (change && options.length ? 'Choose another method or add' : 'No fee route available. Check your account settings and') + ' funds on ' + networkName(tx) + '.'}
        </small>}
        {fee && <>
          <div><span>Network payer</span><span className="fee-value">{fee.networkPayer}</span></div>
          <div><span>Maximum fee you pay</span><span className="fee-value" aria-live="polite">
            {pays ? units(fee.maxAmount) + ' ' + fee.symbol : '$0.00'}
          </span></div>
          {grant && <small>After this fee, {usd(Math.max(0, grant.limit - grant.spent - fee.cost))} of the {usd(grant.limit)} monthly sponsorship remains.</small>}
          <details className="fee-breakdown">
            <summary>Fee details<ChevronDown size={14} /></summary>
            <div>Submission<span className="fee-value">{fee.route}</span></div>
            <div>Network cost<span className="fee-value">{usd(fee.networkCost)}</span></div>
            {fee.source === 'usdc' && <>
              <div><span>{frames ? 'Sponsor' : 'Paymaster'} <Draft topic={frames ? 'fees' : 'paymaster'} /></span><span className="fee-value">{fee.provider}</span></div>
              {fee.markup > 0 && <div>Markup<span className="fee-value">{fee.markup}% included</span></div>}
              <div>{frames ? 'Transfer' : 'Spending approval'}<span className="fee-value">{units(fee.maxAmount)} USDC</span></div>
              {quote.expires && <div>Quote expires<span className="fee-value">{new Date(quote.expires).toLocaleTimeString()}</span></div>}
            </>}
            <small>{fee.refund}</small>
          </details>
        </>}
        {!fee && !change && !quote.expired && <div role="alert">Payer unavailable.<button type="button" onClick={quote.refresh}>Restart approvals</button></div>}
        {quote.expired && <div role="alert">{change ? 'Fee quote expired.' : 'Quote expired. Refresh to restart approvals.'}<button type="button" onClick={quote.refresh}>Refresh quote</button></div>}
      </>}
      {!demo.simulation && demo.ownerOnly(tx) && (
        <div><span>Approval</span><span className="fee-value">Owner signature</span></div>
      )}
      {privateAccount && fee && (
        <div className="fee-visibility">
          <div>Private approval <Draft topic="approval" /></div>
          <small>{demo.needsTwo(tx) ? 'Two signers required.' : 'One signer required.'} A proof would hide signer details. Transfers can still be public.</small>
          <div>Payer visibility {frames && !included && <Draft topic="fees" />}</div>
          <small>{visibility[fee.source]}</small>
        </div>
      )}
      {owner(tx) === 'treasury' && change && <small>Two owners must approve before execution.</small>}
    </div>
  )
}
