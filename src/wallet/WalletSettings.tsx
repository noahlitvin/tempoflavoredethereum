import { useLocation, useSearchParams } from 'react-router-dom'
import { usePreviewToast } from '../PreviewToast'
import AccountMark, { type Account, type Demo } from './AccountMark'
import { Selector } from './WalletChart'
import RpcSettings from './RpcSettings'
import Sponsorships from './Sponsorships'
import './wallet-settings.css'

type Props = { demo: Demo; showUnverified: boolean; onChange: (show: boolean) => void }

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

function FeeSettings({ demo }: { demo: Demo }) {
  const accounts = demo.accounts.filter(a => a.id !== 'meridian' && (demo.scope === 'all' || demo.scope === a.id))
  return (
    <section>
      <h2>Network fees</h2>
      <div className="portfolio-panel wallet-account-fees">
        <p className="wallet-fee-note">
          Automatic tries sponsorship first, then your preferred token, then the other token on the same network.
          Manual uses only your preferred token. You can change how you pay during review.
        </p>
        <div className="wallet-fee-accounts">
          {accounts.map(account => <AccountFees key={account.id} demo={demo} account={account} />)}
        </div>
      </div>
    </section>
  )
}

export default function WalletSettings({ demo, showUnverified, onChange }: Props) {
  const { preview, toast } = usePreviewToast()
  const [params, setParams] = useSearchParams()
  const { hash } = useLocation()
  const accountView = demo.scope !== 'meridian' &&
    (params.get('tab') === 'account' || params.has('sponsorships') || hash === '#sponsorships')

  return (
    <div className="wallet-settings">
      {demo.scope !== 'meridian' && <div className="settings-scope">
        <Selector name="Settings views" options={['App', 'Account']} value={accountView ? 'Account' : 'App'}
          select={view => setParams(view === 'Account' ? { tab: 'account' } : {}, { replace: true })} />
        {accountView && demo.scope !== 'all' && <span><AccountMark id={demo.scope} />{demo.account.name}</span>}
      </div>}
      {accountView ? <>
        <FeeSettings demo={demo} />
        {demo.accountId === 'personal' && <Sponsorships demo={demo} />}
      </> : <>
        <section>
          <h2>Preferences</h2>
          <dl className="portfolio-panel wallet-details">
            <div>
              <dt>Appearance<small>Applies to this browser</small></dt>
              <dd>
                <div className="wallet-chart-options" role="group" aria-label="Appearance">
                  {['System', 'Dark', 'Light'].map(mode => (
                    <button key={mode} aria-pressed={mode === 'System'} onClick={preview}>{mode}</button>
                  ))}
                </div>
              </dd>
            </div>
            <div>
              <dt id="unverified-label">Show unverified assets<small>Tokens outside the default list</small></dt>
              <dd>
                <button className="wallet-switch" role="switch" aria-checked={showUnverified}
                  aria-labelledby="unverified-label" onClick={() => onChange(!showUnverified)} />
              </dd>
            </div>
          </dl>
        </section>
        <RpcSettings />
      </>}
      {toast}
    </div>
  )
}
