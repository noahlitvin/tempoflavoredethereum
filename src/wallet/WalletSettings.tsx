import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { usePreviewToast } from '../PreviewToast'
import { Copy } from '../shared'
import AccountMark, { type Account, type Demo } from './AccountMark'
import { accountName } from './wallet-data'
import AccountImplementation from './AccountImplementation'
import { useWalletAnchor } from './useWalletAnchor'
import './wallet-settings.css'

const storageKey = 'ethereum.demo-wallet.rpc.v1'
const defaultNode = 'https://ethereum-rpc.publicnode.com'

function nodeError(value: string) {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return 'Enter a valid node URL.'
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))
    return 'Use HTTPS or a local HTTP node.'
  // Keep credentials, query parameters and hosted provider tokens out of storage.
  if (url.username || url.password || /[?#@]/.test(value) ||
      !/^\/(?:[a-z0-9._-]{1,20}\/)*[a-z0-9._-]{0,20}$/i.test(url.pathname))
    return 'Use a public node URL without credentials, tokens or query parameters.'
}

function readNode() {
  try {
    const saved = sessionStorage.getItem(storageKey)
    if (saved && !nodeError(saved)) return saved
  } catch {
    // Private browsing may disable session storage.
  }
  return defaultNode
}

type Props = { demo: Demo; showUnverified: boolean; onChange: (show: boolean) => void }

function AccountFees({ demo, account: { id, name } }: { demo: Demo; account: Account }) {
  const { automatic, token, allowSponsor } = demo.feePreferences(id)
  return (
    <div className="portfolio-panel wallet-account-fees">
      <h3><AccountMark id={id} />{name}</h3>
      <dl>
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
      <p className="wallet-fee-note">
        Automatic tries sponsorship first, then your preferred token, then the other token on the same network.
        Manual uses only your preferred token. You can change how you pay during review.
      </p>
      <div className="wallet-fee-accounts">
        {accounts.map(account => <AccountFees key={account.id} demo={demo} account={account} />)}
      </div>
      <Link className="wallet-fee-link" to="/terminal/security?sponsorships=1">Cover network fees for others <ChevronRight size={15} /></Link>
    </section>
  )
}

export default function WalletSettings({ demo, showUnverified, onChange }: Props) {
  useWalletAnchor('account-implementation', 'center')
  const accountAddress = demo.account.address
  const { preview, toast } = usePreviewToast()
  const [saved, setSaved] = useState(readNode)
  const [draft, setDraft] = useState(saved)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  function save(value: string) {
    const invalid = nodeError(value)
    if (invalid) {
      setError(invalid)
      return
    }
    try {
      if (value === defaultNode) sessionStorage.removeItem(storageKey)
      else sessionStorage.setItem(storageKey, value)
    } catch {
      setError('Enable session storage to save this preference.')
      return
    }
    setDraft(value)
    setSaved(value)
    setError('')
    setStatus(value === defaultNode ? 'Default restored' : 'Saved for this session')
  }

  return (
    <div className="wallet-settings">
      <section>
        <h2>{demo.account.name}</h2>
        <dl className="portfolio-panel">
          <div>
            <dt>Email<small>Signs in with an emailed code</small></dt>
            <dd>Not available</dd>
          </div>
          <div>
            <dt>Wallet address<small>Demo account</small></dt>
            <dd><code>{accountAddress}</code><Copy value={accountAddress} /></dd>
          </div>
          <AccountImplementation demo={demo} id="account-implementation" />
          <div>
            <dt>Security emails<small>Sent when a signer or connection changes</small></dt>
            <dd>Not available</dd>
          </div>
        </dl>
      </section>
      {demo.scope !== 'meridian' && <FeeSettings demo={demo} />}
      <section>
        <h2>Preferences</h2>
        <dl className="portfolio-panel">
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
      {toast}
      <details className="wallet-node">
        <summary>Ethereum Mainnet<ChevronRight size={16} /></summary>
        {demo.accountId === 'personal' && <div className="wallet-ens">ENS name <span>{accountName}</span><Copy value={accountName} /></div>}
        <form className="portfolio-panel" noValidate onSubmit={event => {
          event.preventDefault()
          save(draft.trim())
        }}>
          <h2><label htmlFor="wallet-node">Node RPC URL</label></h2>
          <p id="wallet-node-hint">Demo only. This tab remembers your preference without connecting to the node.</p>
          <input
            id="wallet-node"
            type="url"
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            value={draft}
            placeholder={defaultNode}
            aria-invalid={!!error}
            aria-describedby={error ? 'wallet-node-error' : 'wallet-node-hint'}
            onChange={event => {
              setDraft(event.target.value)
              setStatus('')
              setError('')
            }}
          />
          {error && <p id="wallet-node-error" role="alert">{error}</p>}
          <div className="wallet-node-actions">
            <span role="status">{status}</span>
            <button type="button" disabled={saved === defaultNode && draft === defaultNode}
              onClick={() => save(defaultNode)}>Use default</button>
            <button type="submit" disabled={draft.trim() === saved}>Save</button>
          </div>
        </form>
      </details>
    </div>
  )
}
