import { useState } from 'react'
import { ChainMark } from '../ChainDialog'
import './rpc-settings.css'

const networks = [
  { name: 'Ethereum', id: 'wallet-node', defaultNode: 'https://ethereum-rpc.publicnode.com' },
  { name: 'Base', id: 'wallet-node-base', defaultNode: 'https://mainnet.base.org' },
  { name: 'Arbitrum', id: 'wallet-node-arbitrum', defaultNode: 'https://arb1.arbitrum.io/rpc' },
  { name: 'Robinhood Chain', id: 'wallet-node-robinhood', defaultNode: 'https://rpc.mainnet.chain.robinhood.com' },
]

function storageKey(name: string) {
  // Keep the original Ethereum preference across upgrades.
  const key = 'ethereum.demo-wallet.rpc.v1'
  return name === 'Ethereum' ? key : key + '.' + name
}

export function clearRpcSettings() {
  try {
    for (const { name } of networks) sessionStorage.removeItem(storageKey(name))
  } catch {
    // The demo can also run without browser storage.
  }
}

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

function readNode(key: string, defaultNode: string) {
  try {
    const saved = sessionStorage.getItem(key)
    if (saved && !nodeError(saved)) return saved
  } catch {
    // Private browsing may disable session storage.
  }
  return defaultNode
}

function RpcRow({ name, id, defaultNode }: typeof networks[number]) {
  const label = name === 'Ethereum' ? 'Ethereum Mainnet' : name
  const key = storageKey(name)
  const [saved, setSaved] = useState(() => readNode(key, defaultNode))
  const [draft, setDraft] = useState(saved)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  function save(value: string) {
    setStatus('')
    const invalid = nodeError(value)
    if (invalid) {
      setError(invalid)
      return
    }
    try {
      if (value === defaultNode) sessionStorage.removeItem(key)
      else sessionStorage.setItem(key, value)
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
    <form aria-label={label} noValidate onSubmit={event => {
      event.preventDefault()
      save(draft.trim())
    }}>
      <label htmlFor={id}><ChainMark name={name} />{label}</label>
      <input
        id={id}
        aria-label={label + ' RPC URL'}
        type="url"
        autoComplete="off"
        spellCheck={false}
        autoCapitalize="none"
        value={draft}
        placeholder={defaultNode}
        aria-invalid={!!error}
        aria-describedby={error ? id + '-error' : 'wallet-node-hint'}
        onChange={event => {
          setDraft(event.target.value)
          setStatus('')
          setError('')
        }}
      />
      <div className="rpc-actions">
        <button type="button" disabled={saved === defaultNode && draft === defaultNode}
          onClick={() => save(defaultNode)}>Use default</button>
        <button type="submit" disabled={draft.trim() === saved}>Save</button>
      </div>
      {error && <p id={id + '-error'} role="alert">{error}</p>}
      <span role="status">{status}</span>
    </form>
  )
}

export default function RpcSettings() {
  return (
    <section aria-labelledby="rpc-title">
      <h2 id="rpc-title">Network RPCs</h2>
      <div className="portfolio-panel rpc-settings">
        <p id="wallet-node-hint">Use public URLs without API keys. This demo saves them in this tab without connecting to the nodes.</p>
        {networks.map(network => <RpcRow key={network.id} {...network} />)}
      </div>
    </section>
  )
}
