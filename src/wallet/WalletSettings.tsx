import { useState } from 'react'
import { Copy } from '../shared'
import { accountAddress, accountName } from './wallet-data'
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

export default function WalletSettings() {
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
      <section className="portfolio-panel">
        <h2>Personal account</h2>
        <dl>
          <div>
            <dt>ENS name</dt>
            <dd>{accountName}<Copy value={accountName} /></dd>
          </div>
          <div>
            <dt>Address</dt>
            <dd><code>{accountAddress}</code><Copy value={accountAddress} /></dd>
          </div>
          <div>
            <dt>Network</dt>
            <dd><img src="/brand/eth.svg" alt="" width="12" height="18" />Ethereum Mainnet</dd>
          </div>
        </dl>
      </section>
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
    </div>
  )
}
