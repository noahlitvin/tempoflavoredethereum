import type { Account, Demo } from './AccountMark'
import Sponsorships from './Sponsorships'
import './wallet-settings.css'

function AccountFees({ demo, account: { id, name } }: { demo: Demo; account: Account }) {
  const { automatic, token, allowSponsor } = demo.feePreferences(id)
  return (
    <div>
      {demo.scope === 'all' && <h3>{name}</h3>}
      <dl className="wallet-details">
        <div>
          <dt>Payment method</dt>
          <dd>
            <select aria-label={name + ' Payment method'} value={automatic ? 'automatic' : 'manual'}
              onChange={event => demo.setFeePreferences(id, { automatic: event.target.value === 'automatic' })}>
              <option value="automatic">Automatic</option>
              <option value="manual">Manual</option>
            </select>
          </dd>
        </div>
        <div>
          <dt>Preferred token</dt>
          <dd>
            <select aria-label={name + ' Preferred token'} value={token}
              onChange={event => demo.setFeePreferences(id, { token: event.target.value as typeof token })}>
              <option value="usdc">USDC</option>
              <option value="eth">ETH</option>
            </select>
          </dd>
        </div>
        {automatic && <div>
          <dt>Allow app sponsorship<small>Let apps pay your fees when they offer to.</small></dt>
          <dd>
            <button className="wallet-switch" role="switch" aria-checked={allowSponsor}
              aria-label={name + ' Allow app sponsorship'}
              onClick={() => demo.setFeePreferences(id, { allowSponsor: !allowSponsor })} />
          </dd>
        </div>}
      </dl>
    </div>
  )
}

export default function NetworkFees({ demo }: { demo: Demo }) {
  if (demo.simulation) return <p className="simulation-note">You can choose how to pay network fees when reviewing a simulated transaction.</p>
  if (demo.scope === 'meridian') return <p className="simulation-note">Network fee settings are unavailable for this read-only subaccount.</p>

  const accounts = demo.accounts.filter(a => a.id !== 'meridian' && (demo.scope === 'all' || demo.scope === a.id))
  return (
    <div className="wallet-network-fees">
      <div className="portfolio-panel wallet-account-fees">
        <p className="wallet-fee-note">
          Automatic tries sponsorship first, then your preferred token, then the other token on the same network.
          Manual uses only your preferred token. You can change how you pay during review.
        </p>
        <div className="wallet-fee-accounts">
          {accounts.map(account => <AccountFees key={account.id} demo={demo} account={account} />)}
        </div>
      </div>
      {demo.accountId === 'personal' && <Sponsorships demo={demo} />}
    </div>
  )
}
