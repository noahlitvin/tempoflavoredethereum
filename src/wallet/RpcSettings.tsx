import { useEffect, useId, useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { ChainDialog, ChainMark } from '../ChainDialog'
import { openDialog } from '../openDialog'
import './wallet-action.css'
import './rpc-settings.css'

const networks = [
  { name: 'Ethereum', chainId: '1', defaultNode: 'https://ethereum-rpc.publicnode.com' },
  { name: 'Base', chainId: '8453', defaultNode: 'https://mainnet.base.org' },
  { name: 'Arbitrum', chainId: '42161', defaultNode: 'https://arb1.arbitrum.io/rpc' },
  { name: 'Robinhood Chain', chainId: '4663', defaultNode: 'https://rpc.mainnet.chain.robinhood.com' },
]

type Network = { name: string; chainId?: string; url: string; defaultNode?: string }
const addedKey = 'ethereum.demo-wallet.rpc.networks.v1'

function storageKey(name: string) {
  // Keep the original Ethereum preference across upgrades.
  const key = 'ethereum.demo-wallet.rpc.v1'
  return name === 'Ethereum' ? key : key + '.' + name
}

export function clearRpcSettings() {
  try {
    sessionStorage.removeItem(addedKey)
    for (const { name } of networks) sessionStorage.removeItem(storageKey(name))
  } catch {
    // The demo can also run without browser storage.
  }
}

function nodeError(value: string) {
  if (!/^https?:\/\/[^\s/\\]+/i.test(value) || /[\s\\]/.test(value)) return 'Enter a valid node URL.'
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

function networkError({ name, chainId, url }: Network, configured: Network[]) {
  if (!name || name.length > 48) return 'Enter a network name of up to 48 characters.'
  if (chainId !== undefined && (!/^[1-9]\d*$/.test(chainId) || !Number.isSafeInteger(Number(chainId))))
    return 'Enter a positive whole number for the chain ID.'
  if (configured.some(n => n.name.toLowerCase() === name.toLowerCase()) || name.toLowerCase() === 'ethereum mainnet')
    return 'This network is already listed.'
  const duplicate = chainId && configured.find(n => n.chainId === chainId)
  if (duplicate) return 'This chain ID is already used by ' + duplicate.name + '.'
  return nodeError(url)
}

function readNetworks() {
  const configured: Network[] = networks.map(n => ({ ...n, url: n.defaultNode }))
  try {
    for (const network of configured) {
      const saved = sessionStorage.getItem(storageKey(network.name))
      if (saved && !nodeError(saved)) network.url = saved
    }
    const added = JSON.parse(sessionStorage.getItem(addedKey) ?? '[]')
    if (Array.isArray(added)) {
      for (const entry of added) {
        if (typeof entry?.name !== 'string' || typeof entry.url !== 'string' ||
            (entry.chainId !== undefined && typeof entry.chainId !== 'string')) continue
        const { name, chainId, url } = entry
        if (!networkError(entry, configured)) configured.push({ name, chainId, url })
      }
    }
  } catch {
    // Ignore invalid data or unavailable tab storage.
  }
  return configured
}

function RpcRow({ network, update }: { network: Network; update: (url?: string) => string | undefined }) {
  const { name, chainId, defaultNode, url } = network
  const label = name === 'Ethereum' ? 'Ethereum Mainnet' : name
  const id = useId()
  const [draft, setDraft] = useState(url)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  function save(value?: string) {
    setStatus('')
    const invalid = value === undefined ? update() : nodeError(value) || update(value)
    if (invalid) {
      setError(invalid)
      return
    }
    if (value === undefined) return
    setDraft(value)
    setError('')
    setStatus(value === defaultNode ? 'Default restored' : 'Saved for this session')
  }

  return (
    <form aria-label={label} noValidate onSubmit={event => {
      event.preventDefault()
      save(draft.trim())
    }}>
      <label htmlFor={id}>
        <ChainMark name={name} />
        <span>{label}{!defaultNode && chainId && <small>Chain ID {chainId}</small>}</span>
      </label>
      <input
        id={id}
        aria-label={label + ' RPC URL'}
        type="url"
        autoComplete="off"
        spellCheck={false}
        autoCapitalize="none"
        value={draft}
        placeholder={defaultNode ?? 'https://'}
        aria-invalid={!!error}
        aria-describedby={error ? id + '-error' : 'wallet-node-hint'}
        onChange={event => {
          setDraft(event.target.value)
          setStatus('')
          setError('')
        }}
      />
      <div className="rpc-actions">
        {defaultNode
          ? <button type="button" disabled={url === defaultNode && draft === defaultNode}
              onClick={() => save(defaultNode)}>Use default</button>
          : <button type="button" onClick={() => save()}>Remove</button>}
        <button type="submit" disabled={draft.trim() === url}>Save</button>
      </div>
      {error && <p id={id + '-error'} role="alert">{error}</p>}
      <span role="status">{status}</span>
    </form>
  )
}

function AddNetwork({ selected, add, close }: {
  selected: string
  add: (network: Network) => string | undefined
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  useEffect(() => { openDialog(dialog.current) }, [])

  return (
    <dialog ref={dialog} className="wallet-action rpc-add" aria-labelledby="rpc-add-title"
      onClose={close} onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
      <form noValidate autoComplete="off" onChange={() => setError('')} onSubmit={e => {
        e.preventDefault()
        const fields = new FormData(e.currentTarget)
        const name = selected || String(fields.get('name')).trim()
        const chainId = selected ? undefined : String(fields.get('chainId')).trim()
        const url = String(fields.get('url')).trim()
        const invalid = add({ name, chainId, url })
        if (invalid) setError(invalid)
        else dialog.current?.close()
      }}>
        <header>
          {selected && <ChainMark name={selected} />}
          <h2 id="rpc-add-title">{selected || 'Custom network'}</h2>
          <button type="button" className="icon" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
        </header>
        {!selected && <>
          <label className="wa-field">Network name
            <input name="name" maxLength={48} placeholder="My network" />
          </label>
          <label className="wa-field">Chain ID
            <input name="chainId" inputMode="numeric" placeholder="31337" />
          </label>
        </>}
        <label className="wa-field">RPC URL
          <input name="url" type="url" placeholder="https://" spellCheck={false} autoCapitalize="none" />
        </label>
        {error && <div role="alert" className="wa-error">{error}</div>}
        <button className="btn wa-submit">Save</button>
      </form>
    </dialog>
  )
}

export default function RpcSettings() {
  const [configured, setConfigured] = useState(readNetworks)
  const [browsing, browse] = useState(false)
  const [selected, select] = useState<string>()
  const panel = useRef<HTMLDivElement>(null)

  function persist(next: Network[], changed?: Network) {
    try {
      if (changed?.defaultNode) {
        const key = storageKey(changed.name)
        if (changed.url === changed.defaultNode) sessionStorage.removeItem(key)
        else sessionStorage.setItem(key, changed.url)
      } else {
        const added = next.filter(n => !n.defaultNode)
        if (added.length) sessionStorage.setItem(addedKey, JSON.stringify(added))
        else sessionStorage.removeItem(addedKey)
      }
      setConfigured(next)
    } catch {
      return 'Enable session storage to save this preference.'
    }
  }

  function choose(name: string) {
    const index = configured.findIndex(n => n.name.toLowerCase() === name.toLowerCase())
    if (index < 0) select(name)
    else panel.current?.querySelectorAll('input')[index]?.focus()
  }

  return (
    <section aria-labelledby="rpc-title">
      <h2 id="rpc-title">Network RPCs</h2>
      <div className="portfolio-panel rpc-settings" ref={panel}>
        <p id="wallet-node-hint">Use public URLs without API keys.</p>
        {configured.map(network => (
          <RpcRow key={network.name} network={network} update={url => {
            if (url === undefined) return persist(configured.filter(n => n !== network))
            const changed = { ...network, url }
            return persist(configured.map(n => n === network ? changed : n), changed)
          }} />
        ))}
        <div className="rpc-add-actions">
          <button className="btn" aria-haspopup="dialog" onClick={() => browse(true)}><Plus size={16} />Add network</button>
          <button className="btn" aria-haspopup="dialog" onClick={() => select('')}>Custom network</button>
        </div>
      </div>
      {browsing && <ChainDialog choose={choose} close={() => browse(false)} />}
      {selected !== undefined && <AddNetwork selected={selected} close={() => select(undefined)}
        add={network => networkError(network, configured) || persist([...configured, network])} />}
    </section>
  )
}
